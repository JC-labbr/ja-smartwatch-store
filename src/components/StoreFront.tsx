'use client';

import { useState, useMemo } from 'react';
import {
  ShoppingBag,
  Search,
  X,
  Plus,
  Minus,
  Trash2,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Lock,
} from 'lucide-react';
import Link from 'next/link';
import { Product, CartItem, ProductVariation } from '@/types/store';
import ProductCarousel from './ProductCarousel';

interface StoreFrontProps {
  initialProducts: Product[];
}

const CATEGORIES = ['Todos', 'Smartwatch', 'Pulseira', 'Carregador', 'Película', 'Kit'];

export default function StoreFront({ initialProducts }: StoreFrontProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [searchQuery, setSearchQuery] = useState('');

  // Guarda qual variação está selecionada em cada card de produto: { [productId]: variationId }
  const [selectedVariations, setSelectedVariations] = useState<Record<number, number>>(() => {
    const initialMap: Record<number, number> = {};
    initialProducts.forEach((p) => {
      if (p.variations && p.variations.length > 0) {
        const available = p.variations.find((v) => v.stock_quantity > 0) || p.variations[0];
        initialMap[p.id] = available.id;
      }
    });
    return initialMap;
  });

  // Estado do Carrinho
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Dados do cliente no Checkout
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('PIX');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const formatBRL = (value: number) =>
    value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  // Filtra produtos por categoria e busca
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (!p.is_active) return false;
      const matchesCategory =
        selectedCategory === 'Todos' ||
        p.category.toLowerCase() === selectedCategory.toLowerCase();
      const matchesSearch =
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCategory && matchesSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  // Adiciona variação escolhida ao carrinho
  const handleAddToCart = (product: Product, variation: ProductVariation) => {
    if (variation.stock_quantity <= 0) return;

    const basePrice = Number(product.promo_price || product.sale_price);
    const finalPrice = basePrice + Number(variation.extra_price || 0);

    setCart((prev) => {
      const existingIndex = prev.findIndex((item) => item.variation_id === variation.id);
      if (existingIndex > -1) {
        const updated = [...prev];
        if (updated[existingIndex].quantity < variation.stock_quantity) {
          updated[existingIndex].quantity += 1;
        }
        return updated;
      }
      return [
        ...prev,
        {
          product_id: product.id,
          product_name: product.name,
          variation_id: variation.id,
          variation_name: variation.variation_name,
          unit_price: finalPrice,
          quantity: 1,
          max_stock: variation.stock_quantity,
          image: product.images?.[0] || '/images/logo-ja.png',
        },
      ];
    });

    setIsCartOpen(true);
  };

  const updateCartQty = (variationId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.variation_id !== variationId) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          if (nextQty > item.max_stock) return item;
          return { ...item, quantity: nextQty };
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const removeCartItem = (variationId: number) => {
    setCart((prev) => prev.filter((item) => item.variation_id !== variationId));
  };

  const cartTotal = cart.reduce((acc, item) => acc + item.unit_price * item.quantity, 0);
  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  // Finaliza pedido no banco (baixa estoque) e abre WhatsApp
  const handleCheckoutWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    if (!customerName.trim()) {
      alert('Por favor, informe seu nome para identificar o pedido.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: customerName,
          customer_phone: customerPhone,
          payment_method: paymentMethod,
          notes,
          items: cart.map((item) => ({
            variation_id: item.variation_id,
            quantity: item.quantity,
          })),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.error || 'Erro ao registrar pedido.');
        setIsSubmitting(false);
        return;
      }

      // Atualiza estoque localmente na tela
      setProducts((prevProducts) =>
        prevProducts.map((prod) => ({
          ...prod,
          variations: prod.variations.map((v) => {
            const orderedItem = cart.find((c) => c.variation_id === v.id);
            if (!orderedItem) return v;
            return { ...v, stock_quantity: Math.max(0, v.stock_quantity - orderedItem.quantity) };
          }),
        }))
      );

      // Monta mensagem formatada para o WhatsApp da J&A Smartwatch
      const itemsText = cart
        .map(
          (item) =>
            `• *${item.quantity}x ${item.product_name}*\n   Modelo/Cor: _${item.variation_name}_\n   Subtotal: ${formatBRL(
              item.unit_price * item.quantity
            )}`
        )
        .join('\n\n');

      const message =
        `⌚ *NOVO PEDIDO - J&A SMARTWATCH*\n` +
        `📋 *Pedido:* #${data.order.order_code}\n` +
        `👤 *Cliente:* ${customerName}\n` +
        (customerPhone ? `📱 *Contato:* ${customerPhone}\n` : '') +
        `💳 *Pagamento:* ${paymentMethod}\n` +
        `────────────────────\n` +
        `${itemsText}\n` +
        `────────────────────\n` +
        `💰 *TOTAL: ${formatBRL(cartTotal)}*\n` +
        (notes ? `📝 *Obs:* ${notes}\n` : '') +
        `\nOlá! Acabei de reservar meu pedido pelo catálogo e gostaria de concluir o pagamento.`;

      const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '5522998581210';
      const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;

      setCart([]);
      setIsCartOpen(false);
      window.open(whatsappUrl, '_blank');
    } catch (error) {
      alert('Falha de conexão ao finalizar o pedido.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#09090B]">
      {/* Cabeçalho Fixo */}
      <header className="sticky top-0 z-40 border-b border-[#D4AF37]/25 bg-[#09090B]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          {/* Logomarca */}
          <div className="flex items-center gap-3">
            <img
              src="/images/logo-ja.png"
              alt="Logo J&A Smartwatch"
              className="h-12 w-12 rounded-full border border-[#D4AF37]/50 object-cover shadow-md shadow-[#D4AF37]/10"
            />
            <div>
              <h1 className="text-lg font-bold tracking-wide text-[#D4AF37] sm:text-xl">
                J&A SMARTWATCH
              </h1>
              <p className="text-[11px] text-zinc-400">Seu tempo passa por aqui!</p>
            </div>
          </div>

          {/* Barra de Busca Desktop */}
          <div className="hidden flex-1 max-w-md md:block">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar smartwatch, pulseira, carregador..."
                className="w-full rounded-full border border-zinc-800 bg-[#121215] py-2 pl-10 pr-4 text-sm text-white placeholder-zinc-500 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
          </div>

          {/* Ações (Admin + Carrinho) */}
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/admin"
              title="Painel Administrativo"
              className="rounded-full border border-zinc-800 bg-[#121215] p-2.5 text-zinc-400 transition hover:border-[#D4AF37]/50 hover:text-[#D4AF37]"
            >
              <Lock className="h-4 w-4" />
            </Link>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative flex items-center gap-2 rounded-full bg-gradient-to-r from-[#D4AF37] to-[#B89225] px-4 py-2.5 text-sm font-bold text-black shadow-lg shadow-[#D4AF37]/20 transition hover:brightness-110"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Sacola</span>
              {cartCount > 0 && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black text-xs font-extrabold text-[#D4AF37]">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Busca Mobile */}
        <div className="px-4 pb-3 md:hidden">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar no catálogo..."
              className="w-full rounded-full border border-zinc-800 bg-[#121215] py-2 pl-10 pr-4 text-sm text-white placeholder-zinc-500 focus:border-[#D4AF37] focus:outline-none"
            />
          </div>
        </div>
      </header>

      {/* Banner Principal */}
      <section className="mx-auto w-full max-w-7xl px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-[#121215] shadow-2xl">
          <img        
            src="/images/banner-ja.png"
            alt="Banner J&A Smartwatch - Tecnologia que acompanha o seu ritmo"
            className="block w-full h-auto"          
          />
        </div>
      </section>

      {/* Filtro de Categorias */}
      <section className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold tracking-wide transition sm:text-sm ${
                  active
                    ? 'bg-[#D4AF37] text-black shadow-md shadow-[#D4AF37]/20'
                    : 'border border-zinc-800 bg-[#121215] text-zinc-300 hover:border-[#D4AF37]/50 hover:text-[#D4AF37]'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </section>

      {/* Grade de Produtos */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-12 text-center">
            <Sparkles className="mx-auto mb-3 h-10 w-10 text-[#D4AF37]/60" />
            <h2 className="text-lg font-semibold text-white">Nenhum produto encontrado</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Tente selecionar outra categoria ou cadastre novos produtos no painel administrativo.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((product) => {
              const variations = product.variations || [];
              const currentVarId = selectedVariations[product.id];
              const activeVariation =
                variations.find((v) => v.id === currentVarId) || variations[0];

              const totalStock = variations.reduce((sum, v) => sum + Number(v.stock_quantity), 0);
              const isProductOutOfStock = variations.length === 0 || totalStock <= 0;
              const isVariationOutOfStock =
                !activeVariation || Number(activeVariation.stock_quantity) <= 0;

              const basePrice = Number(product.promo_price || product.sale_price);
              const finalPrice =
                basePrice + Number(activeVariation ? activeVariation.extra_price : 0);
              const hasPromo =
                product.promo_price && Number(product.promo_price) < Number(product.sale_price);

              return (
                <article
                  key={product.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-zinc-800/90 bg-[#121215] transition hover:border-[#D4AF37]/50 hover:shadow-xl hover:shadow-[#D4AF37]/5"
                >
                  {/* Carrossel de Fotos */}
                  

<ProductCarousel
                    images={product.images}
                    productName={product.name}
                    isOutOfStock={isProductOutOfStock}
                  />

                  {/* Conteúdo do Card */}
                  <div className="flex flex-1 flex-col p-4">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37]">
                      {product.category}
                    </span>

                    <h3 className="mt-1 text-base font-bold text-white line-clamp-2">
                      {product.name}
                    </h3>

                    {product.description && (
                      <p className="mt-1.5 text-xs leading-relaxed text-zinc-400 line-clamp-3">
                        {product.description}
                      </p>
                    )}

                    {/* Seletor de Variações */}
                    {variations.length > 0 && (
                      <div className="mt-4">
                        <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1.5">
                          <span>Escolha a opção:</span>
                          {activeVariation && (
                            <span
                              className={
                                activeVariation.stock_quantity > 0
                                  ? 'text-emerald-400'
                                  : 'text-red-400'
                              }
                            >
                              {activeVariation.stock_quantity > 0
                                ? `${activeVariation.stock_quantity} un. disponíveis`
                                : 'Sem estoque'}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {variations.map((v) => {
                            const selected = activeVariation?.id === v.id;
                            const noStock = Number(v.stock_quantity) <= 0;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() =>
                                  setSelectedVariations((prev) => ({
                                    ...prev,
                                    [product.id]: v.id,
                                  }))
                                }
                                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                                  selected
                                    ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]'
                                    : noStock
                                    ? 'border-zinc-800/60 bg-zinc-900/40 text-zinc-600 line-through'
                                    : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600'
                                }`}
                              >
                                {v.variation_name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Preço e Botão Comprar */}
                    <div className="mt-auto pt-5">
                      <div className="mb-3">
                        {hasPromo && (
                          <span className="block text-xs text-zinc-500 line-through">
                            {formatBRL(
                              Number(product.sale_price) +
                                Number(activeVariation?.extra_price || 0)
                            )}
                          </span>
                        )}
                        <span className="text-xl font-extrabold text-[#D4AF37]">
                          {formatBRL(finalPrice)}
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={isVariationOutOfStock}
                        onClick={() => activeVariation && handleAddToCart(product, activeVariation)}
                        className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold transition ${
                          isVariationOutOfStock
                            ? 'cursor-not-allowed bg-zinc-800 text-zinc-500'
                            : 'bg-gradient-to-r from-[#D4AF37] to-[#B89225] text-black shadow-md shadow-[#D4AF37]/15 hover:brightness-110 active:scale-[0.99]'
                        }`}
                      >
                        <ShoppingBag className="h-4 w-4" />
                        {isVariationOutOfStock ? 'Opção Esgotada' : 'Adicionar à Sacola'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Rodapé */}
      <footer className="border-t border-zinc-900 bg-[#070709] py-8 text-center text-xs text-zinc-500">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 text-zinc-300">
            <ShieldCheck className="h-4 w-4 text-[#D4AF37]" />
            <span>J&A Smartwatch — Garantia e Qualidade em cada detalhe.</span>
          </div>
          <p>Atendimento direto via WhatsApp: (22) 99858-1210</p>
        </div>
      </footer>

      {/* Gaveta Lateral do Carrinho (Checkout WhatsApp) */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-md flex-col border-l border-[#D4AF37]/30 bg-[#121215] shadow-2xl">
            {/* Topo do Carrinho */}
            <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-[#D4AF37]" />
                <h2 className="text-base font-bold text-white">Sua Sacola ({cartCount})</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Lista de Itens */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {cart.length === 0 ? (
                <div className="py-16 text-center text-zinc-400">
                  <ShoppingBag className="mx-auto mb-3 h-10 w-10 text-zinc-600" />
                  <p className="text-sm">Sua sacola está vazia.</p>
                </div>
              ) : (
                <>
                  {cart.map((item) => (
                    <div
                      key={item.variation_id}
                      className="flex gap-3 rounded-xl border border-zinc-800 bg-[#09090B] p-3"
                    >
                      <img
                        src={item.image}
                        alt={item.product_name}
                        className="h-16 w-16 rounded-lg object-cover border border-zinc-800"
                      />
                      <div className="flex-1">
                        <h4 className="text-sm font-semibold text-white line-clamp-1">
                          {item.product_name}
                        </h4>
                        <p className="text-xs text-[#D4AF37]">{item.variation_name}</p>
                        <p className="mt-1 text-sm font-bold text-zinc-200">
                          {formatBRL(item.unit_price * item.quantity)}
                        </p>

                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-[#121215] px-2 py-1">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.variation_id, -1)}
                              className="text-zinc-400 hover:text-white"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="text-xs font-bold text-white px-1">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.variation_id, 1)}
                              className="text-zinc-400 hover:text-white"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => removeCartItem(item.variation_id)}
                            className="text-zinc-500 hover:text-red-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Formulário de Identificação para o WhatsApp */}
                  <form id="whatsapp-checkout" onSubmit={handleCheckoutWhatsApp} className="space-y-3 pt-4 border-t border-zinc-800">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                      Dados para Reserva & WhatsApp
                    </h3>

                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Seu Nome *</label>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Ex: Carlos Silva"
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Seu WhatsApp</label>
                      <input
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="(22) 99999-9999"
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Forma de Pagamento</label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
                      >
                        <option value="PIX">Pix</option>
                        <option value="CARTAO_CREDITO">Cartão de Crédito</option>
                        <option value="CARTAO_DEBITO">Cartão de Débito</option>
                        <option value="DINHEIRO">Dinheiro na Entrega</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">Observações (opcional)</label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Ex: Entrega no centro, embrulhar para presente..."
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                  </form>
                </>
              )}
            </div>

            {/* Rodapé do Carrinho */}
            {cart.length > 0 && (
              <div className="border-t border-zinc-800 bg-[#09090B] p-5 space-y-3">
                <div className="flex items-center justify-between text-base font-bold">
                  <span className="text-zinc-300">Total do Pedido:</span>
                  <span className="text-xl text-[#D4AF37]">{formatBRL(cartTotal)}</span>
                </div>

                <button
                  type="submit"
                  form="whatsapp-checkout"
                  disabled={isSubmitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] py-3.5 text-sm font-extrabold text-black shadow-lg transition hover:brightness-110 disabled:opacity-50"
                >
                  <MessageCircle className="h-5 w-5" />
                  {isSubmitting ? 'Reservando Estoque...' : 'Finalizar Pedido no WhatsApp'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}