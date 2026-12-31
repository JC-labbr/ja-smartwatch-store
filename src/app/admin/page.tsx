'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Truck,
  Plus,
  Trash2,
  Upload,
  CheckCircle2,
  XCircle,
  LogOut,
  ArrowLeft,
  DollarSign,
  TrendingUp,
  Clock,
  Eye,
  EyeOff,
  Search,
  Layers,
  X,
  Pencil,
  FileText,
  Receipt,
  ShieldAlert,
  ArrowDownCircle,
  Send,
  RotateCcw,
} from 'lucide-react';
import { Product } from '@/types/store';

interface OrderItem {
  id: number;
  product_name: string;
  variation_name: string;
  quantity: number;
  unit_price: string | number;
  unit_cost: string | number;
}

interface Order {
  id: number;
  order_code: string;
  customer_name: string;
  customer_phone: string;
  status: 'AGUARDANDO_PAGAMENTO' | 'PAGO' | 'CANCELADO';
  payment_method: string;
  payment_fee: string | number;
  total_amount: string | number;
  total_cost: string | number;
  notes: string;
  created_at: string;
  items: OrderItem[];
}

interface Supplier {
  id: number;
  name: string;
  contact_name: string;
  phone: string;
  document: string;
  notes: string;
}

interface StockEntry {
  id: number;
  order_number: string | null;
  supplier_id: number | null;
  supplier_name: string | null;
  variation_id: number;
  product_id: number;
  product_name: string;
  variation_name: string;
  quantity: number;
  unit_cost: string | number;
  total_cost: string | number;
  shipping_cost?: string | number;
  sale_price?: string | number;
  notes: string;
  entry_date: string;
}

interface BatchPurchaseItem {
  variation_id: number;
  label: string;
  quantity: number;
  unit_cost: number;
  new_sale_price: number;
}

interface GroupedInvoice {
  order_number: string;
  supplier_id: number | null;
  supplier_name: string;
  notes: string;
  entry_date: string;
  shipping_cost: number;
  items_subtotal: number;
  grand_total: number;
  items: StockEntry[];
}

interface Expense {
  id: number;
  description: string;
  category: string;
  supplier_id: number | null;
  supplier_name: string | null;
  amount: string | number;
  due_date: string;
  paid_date: string | null;
  status: 'PENDENTE' | 'PAGO';
  notes: string;
}

interface WarrantyReturn {
  id: number;
  rma_code: string;
  customer_name: string;
  customer_phone: string;
  order_code: string;
  variation_id: number;
  supplier_id: number | null;
  supplier_name: string | null;
  supplier_phone: string | null;
  product_name: string;
  variation_name: string;
  quantity: number;
  defect_description: string;
  customer_resolution: string;
  status:
    | 'RECEBIDO_CLIENTE'
    | 'ENVIADO_FORNECEDOR'
    | 'REENVIO_FORNECEDOR'
    | 'RESOLVIDO_ESTOQUE'
    | 'RESOLVIDO_CREDITO';
  supplier_tracking: string;
  return_tracking?: string;
  sent_to_supplier_at: string | null;
  resolved_at: string | null;
  notes: string;
  created_at: string;
}

interface DailyReport {
  id: number;
  report_date: string;
  status: string;
  db_latency_ms: number;
  daily_orders_count: number;
  daily_revenue: string | number;
  daily_profit: string | number;
  pending_orders_count: number;
  low_stock_count: number;
  overdue_expenses_count: number;
  open_warranties_count: number;
  report_text: string;
  delivery_channel: string;
  created_at: string;
}

export default function AdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [dailyReports, setDailyReports] = useState<DailyReport[]>([]);
  const [generatingReport, setGeneratingReport] = useState(false);

  const [activeTab, setActiveTab] = useState<
    'dashboard' | 'orders' | 'products' | 'suppliers' | 'expenses' | 'warranties'
  >('dashboard');

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [entries, setEntries] = useState<StockEntry[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [warranties, setWarranties] = useState<WarrantyReturn[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Estados do Formulário de Novo Produto
  const [showProductForm, setShowProductForm] = useState(false);
  const [showQuickProductModal, setShowQuickProductModal] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('Smartwatch');
  const [prodDesc, setProdDesc] = useState('');
  const [prodCost, setProdCost] = useState('');
  const [prodSale, setProdSale] = useState('');
  const [prodPromo, setProdPromo] = useState('');
  const [prodSupplierId, setProdSupplierId] = useState('');
  const [prodImages, setProdImages] = useState<string[]>([]);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [prodVariations, setProdVariations] = useState([
    { variation_name: 'Padrão', sku: '', stock_quantity: 0, min_stock_alert: 2, extra_price: 0 },
  ]);

  // Estados de Fornecedor
  const [supName, setSupName] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supDoc, setSupDoc] = useState('');

  // Estados da Nota / Pedido de Compra em Lote
  const [editingInvoiceOriginalNumber, setEditingInvoiceOriginalNumber] = useState<string | null>(null);
  const [batchSupplierId, setBatchSupplierId] = useState('');
  const [batchOrderNumber, setBatchOrderNumber] = useState('');
  const [batchShippingCost, setBatchShippingCost] = useState('');
  const [batchNotes, setBatchNotes] = useState('');
  const [batchItems, setBatchItems] = useState<BatchPurchaseItem[]>([]);

  const [selectedVarId, setSelectedVarId] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [itemCost, setItemCost] = useState('');
  const [itemSalePrice, setItemSalePrice] = useState('');
  const [batchFilter, setBatchFilter] = useState('');

  // Estados de Contas a Pagar
  const [expDesc, setExpDesc] = useState('');
  const [expCategory, setExpCategory] = useState('Fornecedor / Mercadoria');
  const [expSupplierId, setExpSupplierId] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDueDate, setExpDueDate] = useState('');
  const [expStatus, setExpStatus] = useState<'PENDENTE' | 'PAGO'>('PENDENTE');
  const [expNotes, setExpNotes] = useState('');

  // Estados de Garantia & Remessa ao Fornecedor
  const [warCustomerName, setWarCustomerName] = useState('');
  const [warCustomerPhone, setWarCustomerPhone] = useState('');
  const [warOrderCode, setWarOrderCode] = useState('');
  const [warVarId, setWarVarId] = useState('');
  const [warSupplierId, setWarSupplierId] = useState('');
  const [warQty, setWarQty] = useState('1');
  const [warDefect, setWarDefect] = useState('');
  const [warResolution, setWarResolution] = useState('TROCA_IMEDIATA');
  const [warNotes, setWarNotes] = useState('');

  const formatBRL = (val: number | string) =>
    Number(val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  useEffect(() => {
    fetch('/api/auth')
      .then((res) => {
        if (res.ok) {
          setIsAuthenticated(true);
          loadAllData();
        } else {
          setIsAuthenticated(false);
        }
      })
      .catch(() => setIsAuthenticated(false));
  }, []);

  const loadAllData = async () => {
    setLoadingData(true);
    try {
      const [prodRes, ordRes, supRes, expRes, warRes, repRes] = await Promise.all([
        fetch('/api/products'),
        fetch('/api/orders'),
        fetch('/api/suppliers'),
        fetch('/api/expenses'),
        fetch('/api/warranties'),
        fetch('/cron/daily-report?list=1'),
      ]);
      if (prodRes.ok) setProducts(await prodRes.json());
      if (ordRes.ok) setOrders(await ordRes.json());
      if (supRes.ok) {
        const supData = await supRes.json();
        setSuppliers(supData.suppliers || []);
        setEntries(supData.entries || []);
      }
      if (expRes.ok) setExpenses(await expRes.json());
      if (warRes.ok) setWarranties(await warRes.json());
      if (repRes.ok) {
        const repData = await repRes.json();
        setDailyReports(repData.recentLogs || []);
      }
    } finally {
      setLoadingData(false);
    }
  };

  const handleRunDailyReport = async (sendToWhatsApp = false) => {
    setGeneratingReport(true);

    // Abre a aba imediatamente no clique para evitar bloqueio de pop-up
    const waWindow = sendToWhatsApp ? window.open('about:blank', '_blank') : null;

    // Cancela a requisição automaticamente após 15 segundos
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      const res = await fetch('/cron/daily-report?manual=1', {
        signal: controller.signal,
        cache: 'no-store',
      });
      const data = await res.json();

      if (res.ok && data.report) {
        setDailyReports(data.recentLogs || [data.report]);

        if (sendToWhatsApp) {
          const phone = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '5522998581210').replace(/\D/g, '');
          const text = encodeURIComponent(data.report.report_text);
          const waUrl = `https://wa.me/${phone}?text=${text}`;

          if (waWindow) {
            waWindow.location.href = waUrl;
          } else {
            window.location.href = waUrl;
          }
        }
      } else {
        if (waWindow) waWindow.close();
        alert(data.error || 'Não foi possível gerar o relatório.');
      }
    } catch (error: unknown) {
      if (waWindow) waWindow.close();
      if (error instanceof DOMException && error.name === 'AbortError') {
        alert('Tempo limite de 15s atingido. Atualize a página para conferir se o relatório foi salvo.');
      } else {
        alert('Erro de conexão ao gerar o relatório.');
      }
    } finally {
      clearTimeout(timeoutId);
      setGeneratingReport(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (res.ok) {
      setIsAuthenticated(true);
      loadAllData();
    } else {
      const data = await res.json();
      setLoginError(data.error || 'Erro ao entrar.');
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth', { method: 'DELETE' });
    setIsAuthenticated(false);
  };

  // Indicadores Financeiros Completos (Faturamento x Gastos/Custos x Lucro Líquido)
  const metrics = useMemo(() => {
    const paidOrders = orders.filter((o) => o.status === 'PAGO');
    const pendingOrders = orders.filter((o) => o.status === 'AGUARDANDO_PAGAMENTO');

    const grossRevenue = paidOrders.reduce((acc, o) => acc + Number(o.total_amount), 0);
    const soldProductsCost = paidOrders.reduce((acc, o) => acc + Number(o.total_cost), 0);
    const totalFees = paidOrders.reduce((acc, o) => acc + Number(o.payment_fee || 0), 0);

    // Total investido nas Notas de Compra (Produtos + Frete)
    const totalPurchasesCost = entries.reduce(
      (acc, e) => acc + Number(e.total_cost || 0) + Number(e.shipping_cost || 0),
      0
    );

    // Contas a Pagar (Pagas vs Pendentes)
    const paidExpensesTotal = expenses
      .filter((e) => e.status === 'PAGO')
      .reduce((acc, e) => acc + Number(e.amount || 0), 0);

    const pendingExpensesList = expenses.filter((e) => e.status === 'PENDENTE');
    const pendingExpensesTotal = pendingExpensesList.reduce(
      (acc, e) => acc + Number(e.amount || 0),
      0
    );

    // Gastos Totais Saídos do Caixa = Notas de Compra + Contas Pagas + Taxas Maquininha
    const totalCashOut = totalPurchasesCost + paidExpensesTotal + totalFees;

    // Lucro Líquido sobre Vendas (Faturamento - Custo Mercadoria Vendida - Taxas - Despesas Pagas)
    const salesNetProfit = grossRevenue - soldProductsCost - totalFees - paidExpensesTotal;

    // Saldo Líquido Geral de Caixa (Tudo que entrou nas vendas - Tudo que gastou em compras/contas/taxas)
    const overallCashBalance = grossRevenue - totalCashOut;

    const pendingAmount = pendingOrders.reduce((acc, o) => acc + Number(o.total_amount), 0);

    const byPayment: Record<string, number> = {};
    paidOrders.forEach((o) => {
      const method = o.payment_method || 'OUTROS';
      byPayment[method] = (byPayment[method] || 0) + Number(o.total_amount);
    });

    const lowStockItems: { productName: string; variationName: string; stock: number; min: number }[] = [];
    products.forEach((p) => {
      p.variations?.forEach((v) => {
        if (Number(v.stock_quantity) <= Number(v.min_stock_alert)) {
          lowStockItems.push({
            productName: p.name,
            variationName: v.variation_name,
            stock: Number(v.stock_quantity),
            min: Number(v.min_stock_alert),
          });
        }
      });
    });

    const openWarranties = warranties.filter((w) => !w.status.startsWith('RESOLVIDO'));

    return {
      grossRevenue,
      soldProductsCost,
      totalFees,
      totalPurchasesCost,
      paidExpensesTotal,
      pendingExpensesTotal,
      pendingExpensesCount: pendingExpensesList.length,
      totalCashOut,
      salesNetProfit,
      overallCashBalance,
      pendingAmount,
      pendingCount: pendingOrders.length,
      paidCount: paidOrders.length,
      byPayment,
      lowStockItems,
      openWarrantiesCount: openWarranties.length,
    };
  }, [orders, products, entries, expenses, warranties]);

  // Agrupa entradas do histórico por Nota / Nº do Pedido
  const groupedInvoices = useMemo<GroupedInvoice[]>(() => {
    const map = new Map<string, GroupedInvoice>();

    entries.forEach((entry) => {
      const key = entry.order_number || `SEM-NOTA-${entry.id}`;
      if (!map.has(key)) {
        map.set(key, {
          order_number: key,
          supplier_id: entry.supplier_id,
          supplier_name: entry.supplier_name || 'Fornecedor não informado',
          notes: entry.notes || '',
          entry_date: entry.entry_date,
          shipping_cost: 0,
          items_subtotal: 0,
          grand_total: 0,
          items: [],
        });
      }
      const inv = map.get(key)!;
      inv.items.push(entry);
      inv.items_subtotal += Number(entry.total_cost || 0);
      inv.shipping_cost += Number(entry.shipping_cost || 0);
      inv.grand_total = inv.items_subtotal + inv.shipping_cost;
    });

    const all = Array.from(map.values());
    if (!batchFilter.trim()) return all;

    const q = batchFilter.toLowerCase();
    return all.filter(
      (inv) =>
        inv.order_number.toLowerCase().includes(q) ||
        inv.supplier_name.toLowerCase().includes(q) ||
        inv.items.some((i) => i.product_name.toLowerCase().includes(q))
    );
  }, [entries, batchFilter]);

  // Agrupa garantias abertas por Fornecedor para facilitar a remessa
  const warrantiesBySupplier = useMemo(() => {
    const map = new Map<string, WarrantyReturn[]>();
    warranties
      .filter((w) => w.status === 'RECEBIDO_CLIENTE')
      .forEach((w) => {
        const key = w.supplier_name || 'Sem Fornecedor Vinculado';
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(w);
      });
    return Array.from(map.entries());
  }, [warranties]);

  // Upload múltiplo de fotos
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingImg(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const formData = new FormData();
        formData.append('file', files[i]);
        const res = await fetch('/api/upload', { method: 'POST', body: formData });
        const data = await res.json();
        if (res.ok && data.url) {
          setProdImages((prev) => [...prev, data.url]);
        } else {
          alert(data.error || 'Erro ao enviar uma das imagens.');
        }
      }
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const resetProductForm = () => {
    setProdName('');
    setProdCategory('Smartwatch');
    setProdDesc('');
    setProdCost('');
    setProdSale('');
    setProdPromo('');
    setProdSupplierId('');
    setProdImages([]);
    setProdVariations([
      { variation_name: 'Padrão', sku: '', stock_quantity: 0, min_stock_alert: 2, extra_price: 0 },
    ]);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: prodName,
        category: prodCategory,
        description: prodDesc,
        cost_price: prodCost || 0,
        sale_price: prodSale,
        promo_price: prodPromo || null,
        supplier_id: prodSupplierId || batchSupplierId || null,
        images: prodImages,
        variations: prodVariations,
      }),
    });

    if (res.ok) {
      alert('Produto cadastrado com sucesso!');
      setShowProductForm(false);
      setShowQuickProductModal(false);
      resetProductForm();
      await loadAllData();
    } else {
      alert('Erro ao cadastrar produto.');
    }
  };

  const handleAdjustStock = async (
    productId: number,
    productName: string,
    variationId: number,
    variationName: string,
    currentStock: number
  ) => {
    const input = prompt(
      `Ajustar estoque de:\n${productName} (${variationName})\n\nEstoque atual: ${currentStock} un.\nDigite a nova quantidade em estoque:`,
      String(currentStock)
    );
    if (input === null) return;
    const newQty = Number(input);
    if (isNaN(newQty) || newQty < 0) {
      return alert('Digite um número válido maior ou igual a zero.');
    }

    const res = await fetch(`/api/products/${productId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        variation_id: variationId,
        stock_quantity: newQty,
      }),
    });

    if (res.ok) loadAllData();
  };

  const handleOrderStatus = async (order: Order, newStatus: 'PAGO' | 'CANCELADO') => {
    let fee = 0;
    if (newStatus === 'PAGO') {
      const feeInput = prompt(
        `Confirmar recebimento do pedido #${order.order_code} (${formatBRL(
          order.total_amount
        )})?\nSe houve taxa da maquininha (R$), digite o valor ou deixe 0:`,
        '0'
      );
      if (feeInput === null) return;
      fee = Number(feeInput.replace(',', '.')) || 0;
    } else {
      if (
        !confirm(
          `Cancelar o pedido #${order.order_code}? Os itens serão devolvidos automaticamente ao estoque.`
        )
      ) {
        return;
      }
    }

    const res = await fetch('/api/orders', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        order_id: order.id,
        status: newStatus,
        payment_fee: fee,
      }),
    });

    if (res.ok) loadAllData();
  };

  const handleDeleteOrderItem = async (order: Order, item: OrderItem) => {
    if (
      !confirm(
        `Remover "${item.quantity}x ${item.product_name} (${item.variation_name})" do pedido #${order.order_code}?\n\nA quantidade será devolvida ao estoque e o total do pedido será recalculado.`
      )
    ) {
      return;
    }

    const res = await fetch(`/api/orders?order_id=${order.id}&item_id=${item.id}`, {
      method: 'DELETE',
    });

    if (res.ok) loadAllData();
  };

  const handleDeleteOrder = async (order: Order) => {
    if (
      !confirm(
        `Excluir completamente o pedido #${order.order_code}?\n${
          order.status !== 'CANCELADO' ? 'Os itens serão devolvidos ao estoque.' : ''
        }`
      )
    ) {
      return;
    }

    const res = await fetch(`/api/orders?order_id=${order.id}`, {
      method: 'DELETE',
    });

    if (res.ok) loadAllData();
  };

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/suppliers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: supName,
        contact_name: supContact,
        phone: supPhone,
        document: supDoc,
      }),
    });
    if (res.ok) {
      setSupName('');
      setSupContact('');
      setSupPhone('');
      setSupDoc('');
      loadAllData();
    }
  };

  const handleSelectVariationForBatch = (varId: string) => {
    setSelectedVarId(varId);
    if (!varId) {
      setItemCost('');
      setItemSalePrice('');
      return;
    }
    products.forEach((p) => {
      p.variations?.forEach((v) => {
        if (v.id === Number(varId)) {
          setItemCost(String(p.cost_price || ''));
          setItemSalePrice(String(p.sale_price || ''));
        }
      });
    });
  };

  const handleAddItemToBatch = () => {
    if (!selectedVarId) return alert('Selecione um produto e variação.');
    const qty = Number(itemQty);
    const cost = Number(itemCost);
    const sale = Number(itemSalePrice || 0);
    if (qty <= 0) return alert('Informe uma quantidade válida.');
    if (cost < 0 || itemCost === '') return alert('Informe o custo unitário (R$).');

    let label = '';
    products.forEach((p) => {
      p.variations?.forEach((v) => {
        if (v.id === Number(selectedVarId)) {
          label = `${p.name} — ${v.variation_name}`;
        }
      });
    });

    setBatchItems((prev) => {
      const existing = prev.findIndex((i) => i.variation_id === Number(selectedVarId));
      if (existing > -1) {
        const copy = [...prev];
        copy[existing].quantity += qty;
        copy[existing].unit_cost = cost;
        if (sale > 0) copy[existing].new_sale_price = sale;
        return copy;
      }
      return [
        ...prev,
        {
          variation_id: Number(selectedVarId),
          label,
          quantity: qty,
          unit_cost: cost,
          new_sale_price: sale,
        },
      ];
    });

    setSelectedVarId('');
    setItemQty('1');
    setItemCost('');
    setItemSalePrice('');
  };

  const handleStartEditInvoice = (invoice: GroupedInvoice) => {
    setEditingInvoiceOriginalNumber(invoice.order_number);
    setBatchSupplierId(invoice.supplier_id ? String(invoice.supplier_id) : '');
    setBatchOrderNumber(invoice.order_number);
    setBatchShippingCost(invoice.shipping_cost > 0 ? String(invoice.shipping_cost) : '');
    setBatchNotes(invoice.notes || '');
    setBatchItems(
      invoice.items.map((i) => ({
        variation_id: i.variation_id,
        label: `${i.product_name} — ${i.variation_name}`,
        quantity: Number(i.quantity),
        unit_cost: Number(i.unit_cost),
        new_sale_price: Number(i.sale_price || 0),
      }))
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEditInvoice = () => {
    setEditingInvoiceOriginalNumber(null);
    setBatchSupplierId('');
    setBatchOrderNumber('');
    setBatchShippingCost('');
    setBatchNotes('');
    setBatchItems([]);
  };

  const handleSaveBatchPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (batchItems.length === 0) {
      return alert('Adicione pelo menos um produto à nota.');
    }

    const isEditing = Boolean(editingInvoiceOriginalNumber);

    const res = await fetch('/api/suppliers', {
      method: isEditing ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        isEditing
          ? {
              original_order_number: editingInvoiceOriginalNumber,
              order_number: batchOrderNumber,
              supplier_id: batchSupplierId || null,
              shipping_cost: Number(batchShippingCost || 0),
              notes: batchNotes,
              items: batchItems,
            }
          : {
              action: 'BATCH_STOCK_ENTRY',
              supplier_id: batchSupplierId || null,
              order_number: batchOrderNumber,
              shipping_cost: Number(batchShippingCost || 0),
              notes: batchNotes,
              items: batchItems,
            }
      ),
    });

    const data = await res.json();
    if (res.ok) {
      alert(data.message || 'Nota salva e estoque atualizado!');
      handleCancelEditInvoice();
      loadAllData();
    } else {
      alert(data.error || 'Erro ao salvar nota.');
    }
  };

  const handleDeleteInvoice = async (orderNumber: string) => {
    if (
      !confirm(
        `Excluir completamente a Nota/Lote "${orderNumber}"?\n\nTodas as quantidades dessa nota serão descontadas do estoque atual.`
      )
    ) {
      return;
    }

    const res = await fetch(`/api/suppliers?order_number=${encodeURIComponent(orderNumber)}`, {
      method: 'DELETE',
    });

    if (res.ok) {
      if (editingInvoiceOriginalNumber === orderNumber) handleCancelEditInvoice();
      loadAllData();
    } else {
      alert('Erro ao excluir nota.');
    }
  };

  // Atalho para jogar uma Nota de Compra no Contas a Pagar (ex: boleto a prazo)
  const handleSendInvoiceToPayables = (inv: GroupedInvoice) => {
    setExpDesc(`Nota #${inv.order_number} — ${inv.supplier_name}`);
    setExpCategory('Fornecedor / Mercadoria');
    setExpSupplierId(inv.supplier_id ? String(inv.supplier_id) : '');
    setExpAmount(String(inv.grand_total.toFixed(2)));
    setExpDueDate(new Date().toISOString().slice(0, 10));
    setExpStatus('PENDENTE');
    setExpNotes(inv.notes || '');
    setActiveTab('expenses');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Salvar Conta a Pagar
  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        description: expDesc,
        category: expCategory,
        supplier_id: expSupplierId || null,
        amount: Number(expAmount),
        due_date: expDueDate,
        status: expStatus,
        notes: expNotes,
      }),
    });

    if (res.ok) {
      setExpDesc('');
      setExpAmount('');
      setExpNotes('');
      loadAllData();
    } else {
      alert('Erro ao salvar conta.');
    }
  };

  // Registrar Devolução de Cliente (Garantia)
  const handleCreateWarranty = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/warranties', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: warCustomerName,
        customer_phone: warCustomerPhone,
        order_code: warOrderCode,
        variation_id: Number(warVarId),
        supplier_id: warSupplierId || null,
        quantity: Number(warQty),
        defect_description: warDefect,
        customer_resolution: warResolution,
        notes: warNotes,
      }),
    });

    if (res.ok) {
      alert('Garantia registrada!');
      setWarCustomerName('');
      setWarCustomerPhone('');
      setWarOrderCode('');
      setWarVarId('');
      setWarQty('1');
      setWarDefect('');
      setWarNotes('');
      loadAllData();
    } else {
      alert('Erro ao registrar garantia.');
    }
  };

  // Avançar etapa da Garantia (Enviar ao Fornecedor, Registrar Reenvio ou Baixar Reposição)
  const handleWarrantyAction = async (
    w: WarrantyReturn,
    action: 'SEND_SUPPLIER' | 'RETURN_SHIPPED' | 'RESOLVE_STOCK' | 'RESOLVE_CREDIT'
  ) => {
    let supplierTracking = '';
    let returnTracking = '';

    if (action === 'SEND_SUPPLIER') {
      const input = prompt(
        `Enviar "${w.quantity}x ${w.product_name}" para ${
          w.supplier_name || 'o fornecedor'
        }.\n\nDigite o código de rastreio de envio (ou deixe vazio se ainda não tiver):`,
        ''
      );
      if (input === null) return;
      supplierTracking = input.trim();
    } else if (action === 'RETURN_SHIPPED') {
      const input = prompt(
        `Registrar reenvio da reposição pelo fornecedor ${
          w.supplier_name || ''
        }.\n\nDigite o código de rastreio de volta (ou deixe vazio se ainda não tiver):`,
        ''
      );
      if (input === null) return;
      returnTracking = input.trim();
    } else if (action === 'RESOLVE_STOCK') {
      if (
        !confirm(
          `Confirmar que o fornecedor enviou a reposição de "${w.quantity}x ${w.product_name} (${w.variation_name})"?\n\nEssa quantidade será somada de volta ao seu estoque disponível para venda.`
        )
      ) {
        return;
      }
    } else if (action === 'RESOLVE_CREDIT') {
      if (
        !confirm(
          `Encerrar o chamado #${w.rma_code} como crédito/abate financeiro junto ao fornecedor (sem entrada de peça física no estoque)?`
        )
      ) {
        return;
      }
    }

    const res = await fetch('/api/warranties', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: w.id,
        action,
        supplier_tracking: supplierTracking,
        return_tracking: returnTracking,
      }),
    });

    if (res.ok) loadAllData();
  };

  if (isAuthenticated === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090B] text-[#D4AF37]">
        Verificando acesso...
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090B] px-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm rounded-2xl border border-[#D4AF37]/30 bg-[#121215] p-8 shadow-2xl space-y-5"
        >
          <div className="text-center">
            <img
              src="/images/logo-ja.png"
              alt="Logo J&A"
              className="mx-auto h-16 w-16 rounded-full border border-[#D4AF37]/50"
            />
            <h1 className="mt-3 text-lg font-bold text-[#D4AF37]">Painel Administrativo</h1>
            <p className="text-xs text-zinc-400">J&A Smartwatch</p>
          </div>

          {loginError && (
            <div className="rounded-lg bg-red-950/70 border border-red-500/40 p-2.5 text-center text-xs text-red-200">
              {loginError}
            </div>
          )}

          <div>
            <label className="block text-xs text-zinc-400 mb-1">Usuário</label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1">Senha</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B89225] py-3 text-sm font-bold text-black hover:brightness-110"
          >
            Entrar no Sistema
          </button>

          <Link
            href="/"
            className="flex items-center justify-center gap-1.5 text-xs text-zinc-400 hover:text-[#D4AF37]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Voltar para a Loja
          </Link>
        </form>
      </div>
    );
  }

  const previewMargin =
    Number(prodSale) > 0 && Number(prodCost) >= 0
      ? (((Number(prodPromo || prodSale) - Number(prodCost)) / Number(prodPromo || prodSale)) * 100).toFixed(1)
      : '0.0';

  const batchItemsCost = batchItems.reduce((acc, i) => acc + i.quantity * i.unit_cost, 0);
  const batchShipping = Number(batchShippingCost || 0);
  const batchGrandTotal = batchItemsCost + batchShipping;
  const batchTotalUnits = batchItems.reduce((acc, i) => acc + i.quantity, 0);

  // Formulário Reutilizável de Cadastro de Produto
  const renderProductForm = (isQuickModal = false) => (
    <form
      onSubmit={handleCreateProduct}
      className="rounded-2xl border border-[#D4AF37]/40 bg-[#121215] p-6 space-y-5"
    >
      <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
        <div>
          <h3 className="text-sm font-bold text-[#D4AF37]">
            {isQuickModal ? 'Cadastro Rápido de Produto (Para Lançar na Nota)' : 'Cadastrar Novo Produto no Catálogo'}
          </h3>
          <p className="text-[11px] text-zinc-400">
            Preencha os dados básicos, valores e as variações de cor/modelo com estoque separado.
          </p>
        </div>
        {isQuickModal && (
          <button
            type="button"
            onClick={() => setShowQuickProductModal(false)}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-zinc-300 mb-1">Nome do Produto *</label>
          <input
            type="text"
            required
            value={prodName}
            onChange={(e) => setProdName(e.target.value)}
            placeholder="Ex: Smartwatch Ultra 9 AMOLED"
            className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1">Categoria *</label>
          <select
            value={prodCategory}
            onChange={(e) => setProdCategory(e.target.value)}
            className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
          >
            <option value="Smartwatch">Smartwatch</option>
            <option value="Pulseira">Pulseira</option>
            <option value="Carregador">Carregador</option>
            <option value="Película">Película</option>
            <option value="Kit">Kit</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-zinc-300 mb-1">Descrição do Produto</label>
        <textarea
          rows={2}
          value={prodDesc}
          onChange={(e) => setProdDesc(e.target.value)}
          placeholder="Principais funções, tamanho da caixa, compatibilidade..."
          className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1">Preço de Custo (R$) *</label>
          <input
            type="number"
            step="0.01"
            required
            placeholder="0,00"
            value={prodCost}
            onChange={(e) => setProdCost(e.target.value)}
            className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1">Preço de Venda (R$) *</label>
          <input
            type="number"
            step="0.01"
            required
            placeholder="0,00"
            value={prodSale}
            onChange={(e) => setProdSale(e.target.value)}
            className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1">Preço Promocional (R$)</label>
          <input
            type="number"
            step="0.01"
            placeholder="Opcional"
            value={prodPromo}
            onChange={(e) => setProdPromo(e.target.value)}
            className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1">Fornecedor Principal</label>
          <select
            value={prodSupplierId || batchSupplierId}
            onChange={(e) => setProdSupplierId(e.target.value)}
            className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
          >
            <option value="">-- Nenhum --</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="text-xs text-emerald-400">
        Margem de lucro estimada: <strong>{previewMargin}%</strong>
      </p>

      <div className="space-y-2">
        <label className="block text-xs font-bold text-zinc-300">
          Fotos do Carrossel (Selecione 1 ou várias imagens)
        </label>
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#D4AF37]/50 bg-[#09090B] p-4 text-xs text-[#D4AF37] hover:bg-[#D4AF37]/10">
          <Upload className="h-4 w-4" />
          {uploadingImg ? 'Enviando fotos...' : 'Clique para escolher fotos do computador/celular'}
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={handleImageUpload}
            className="hidden"
          />
        </label>

        {prodImages.length > 0 && (
          <div className="flex flex-wrap gap-3 pt-2">
            {prodImages.map((url, idx) => (
              <div key={idx} className="relative h-20 w-20 rounded-lg overflow-hidden border border-zinc-700">
                <img src={url} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setProdImages((prev) => prev.filter((_, i) => i !== idx))}
                  className="absolute right-1 top-1 rounded bg-black/80 p-1 text-red-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3 border-t border-zinc-800 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold text-[#D4AF37]">
              Variações (Cores / Modelos com Estoque Separado)
            </span>
            <p className="text-[11px] text-zinc-400">
              {isQuickModal
                ? 'Dica: deixe Estoque Inicial = 0 se você vai lançar a quantidade agora pela Nota de Compra.'
                : 'Cadastre cada cor ou tamanho do produto e defina seu estoque inicial e alerta mínimo.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setProdVariations((prev) => [
                ...prev,
                { variation_name: '', sku: '', stock_quantity: 0, min_stock_alert: 2, extra_price: 0 },
              ])
            }
            className="rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 px-3 py-1.5 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37]/20"
          >
            + Adicionar Variação
          </button>
        </div>

        <div className="space-y-3">
          {prodVariations.map((v, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-zinc-800 bg-[#09090B] p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Variação #{idx + 1}
                </span>
                {prodVariations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setProdVariations((prev) => prev.filter((_, i) => i !== idx))}
                    className="flex items-center gap-1 text-[11px] text-red-400 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remover
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Cor / Modelo *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Preto 45mm"
                    value={v.variation_name}
                    onChange={(e) => {
                      const copy = [...prodVariations];
                      copy[idx].variation_name = e.target.value;
                      setProdVariations(copy);
                    }}
                    className="w-full rounded-lg border border-zinc-800 bg-[#121215] px-2.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Código SKU</label>
                  <input
                    type="text"
                    placeholder="Ex: SW-PRT-45"
                    value={v.sku}
                    onChange={(e) => {
                      const copy = [...prodVariations];
                      copy[idx].sku = e.target.value;
                      setProdVariations(copy);
                    }}
                    className="w-full rounded-lg border border-zinc-800 bg-[#121215] px-2.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Estoque Inicial (un.) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={v.stock_quantity}
                    onChange={(e) => {
                      const copy = [...prodVariations];
                      copy[idx].stock_quantity = Number(e.target.value);
                      setProdVariations(copy);
                    }}
                    className="w-full rounded-lg border border-zinc-800 bg-[#121215] px-2.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Estoque Mínimo (Alerta)</label>
                  <input
                    type="number"
                    min="0"
                    value={v.min_stock_alert}
                    onChange={(e) => {
                      const copy = [...prodVariations];
                      copy[idx].min_stock_alert = Number(e.target.value);
                      setProdVariations(copy);
                    }}
                    className="w-full rounded-lg border border-zinc-800 bg-[#121215] px-2.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Acréscimo Preço (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0,00"
                    value={v.extra_price}
                    onChange={(e) => {
                      const copy = [...prodVariations];
                      copy[idx].extra_price = Number(e.target.value);
                      setProdVariations(copy);
                    }}
                    className="w-full rounded-lg border border-zinc-800 bg-[#121215] px-2.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          className="rounded-xl bg-[#D4AF37] px-6 py-3 text-sm font-bold text-black hover:brightness-110"
        >
          Salvar Produto no Catálogo
        </button>
        {isQuickModal && (
          <button
            type="button"
            onClick={() => setShowQuickProductModal(false)}
            className="rounded-xl border border-zinc-700 px-4 py-3 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            Cancelar
          </button>
        )}
      </div>
    </form>
  );

  return (
    <div className="min-h-screen bg-[#09090B] text-white">
      {/* Barra Superior */}
      <header className="border-b border-zinc-800 bg-[#121215]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <img src="/images/logo-ja.png" alt="Logo" className="h-10 w-10 rounded-full border border-[#D4AF37]/40" />
            <div>
              <h1 className="text-base font-bold text-[#D4AF37]">Gestão J&A Smartwatch</h1>
              <p className="text-xs text-zinc-400">Controle de Vendas, Estoque, Financeiro e Garantias</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-200 hover:border-[#D4AF37] hover:text-[#D4AF37]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Ver Catálogo
            </Link>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-red-950 hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" /> Sair
            </button>
          </div>
        </div>

        {/* Navegação por Abas */}
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 pb-3 sm:px-6">
          {[
            { id: 'dashboard', label: 'Dashboard & Financeiro', icon: LayoutDashboard },
            { id: 'orders', label: `Pedidos WhatsApp (${orders.length})`, icon: ShoppingCart },
            { id: 'products', label: `Produtos & Estoque (${products.length})`, icon: Package },
            { id: 'suppliers', label: 'Fornecedores & Notas', icon: Truck },
            {
              id: 'expenses',
              label: `Contas a Pagar (${metrics.pendingExpensesCount})`,
              icon: Receipt,
            },
            {
              id: 'warranties',
              label: `Garantia & Remessas (${metrics.openWarrantiesCount})`,
              icon: ShieldAlert,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                  active
                    ? 'bg-[#D4AF37] text-black'
                    : 'bg-[#09090B] text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {loadingData && <p className="mb-4 text-xs text-[#D4AF37]">Atualizando dados...</p>}

        {/* ================================================================= */}
        {/* ABA 1: DASHBOARD & FINANCEIRO (FATURAMENTO x GASTOS x LUCRO REAL) */}
        {/* ================================================================= */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Linha Principal: Relação Direta Faturamento - Gastos = Lucro Líquido */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {/* Card 1: Faturamento (Vendas) */}
              <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-5">
                <div className="flex items-center justify-between text-zinc-400">
                  <span className="text-xs font-semibold">1. Faturamento (Vendas)</span>
                  <DollarSign className="h-4 w-4 text-[#D4AF37]" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white">{formatBRL(metrics.grossRevenue)}</p>
                <p className="mt-1 text-xs text-zinc-500">{metrics.paidCount} vendas confirmadas</p>
              </div>

              {/* Card 2: Gastos / Custos Totais */}
              <div className="rounded-2xl border border-red-900/40 bg-[#121215] p-5">
                <div className="flex items-center justify-between text-zinc-400">
                  <span className="text-xs font-semibold">2. Gastos & Custos Pagos</span>
                  <ArrowDownCircle className="h-4 w-4 text-red-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-red-400">
                  {formatBRL(metrics.totalCashOut)}
                </p>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Notas: {formatBRL(metrics.totalPurchasesCost)} • Contas: {formatBRL(metrics.paidExpensesTotal)}
                </p>
              </div>

              {/* Card 3: Lucro Líquido (O que sobra depois de pagar tudo) */}
              <div className="rounded-2xl border border-emerald-800/50 bg-[#121215] p-5">
                <div className="flex items-center justify-between text-zinc-400">
                  <span className="text-xs font-semibold">3. Lucro Líquido (Caixa Livre)</span>
                  <TrendingUp className="h-4 w-4 text-emerald-400" />
                </div>
                <p
                  className={`mt-2 text-2xl font-extrabold ${
                    metrics.overallCashBalance >= 0 ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {formatBRL(metrics.overallCashBalance)}
                </p>
                <p className="mt-1 text-[11px] text-zinc-400">
                  Faturamento menos todos os gastos pagos
                </p>
              </div>

              {/* Card 4: Contas a Pagar Pendentes */}
              <div
                onClick={() => setActiveTab('expenses')}
                className="cursor-pointer rounded-2xl border border-amber-800/40 bg-[#121215] p-5 hover:border-amber-500/60 transition"
              >
                <div className="flex items-center justify-between text-zinc-400">
                  <span className="text-xs font-semibold">Contas a Pagar (Em Aberto)</span>
                  <Clock className="h-4 w-4 text-amber-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-amber-400">
                  {formatBRL(metrics.pendingExpensesTotal)}
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  {metrics.pendingExpensesCount} contas pendentes (clique p/ ver)
                </p>
              </div>
            </div>

            {/* Quadro Comparativo Detalhado: Dre / Fluxo de Caixa */}
            <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                <div>
                  <h2 className="text-sm font-bold text-[#D4AF37]">
                    Resumo Financeiro: Relação Vendas x Gastos x Sobra Líquida
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    Comparativo transparente entre o que entrou nas vendas e tudo que saiu em compras e despesas.
                  </p>
                </div>
                <span className="rounded-lg bg-[#09090B] border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300">
                  Margem Líquida s/ Vendas Vendidas:{' '}
                  <strong className="text-emerald-400">{formatBRL(metrics.salesNetProfit)}</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 text-xs">
                <div className="rounded-xl border border-zinc-800 bg-[#09090B] p-3.5">
                  <span className="text-zinc-400">(+) Receita de Vendas Pagas</span>
                  <p className="mt-1 text-base font-bold text-white">{formatBRL(metrics.grossRevenue)}</p>
                  <span className="text-[10px] text-zinc-500">
                    + {formatBRL(metrics.pendingAmount)} aguardando pgto
                  </span>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-[#09090B] p-3.5">
                  <span className="text-zinc-400">(-) Compras de Estoque (Notas + Frete)</span>
                  <p className="mt-1 text-base font-bold text-red-400">
                    -{formatBRL(metrics.totalPurchasesCost)}
                  </p>
                  <span className="text-[10px] text-zinc-500">
                    Custo direto dos itens já vendidos: {formatBRL(metrics.soldProductsCost)}
                  </span>
                </div>

                <div className="rounded-xl border border-zinc-800 bg-[#09090B] p-3.5">
                  <span className="text-zinc-400">(-) Despesas Pagas & Taxas Cartão</span>
                  <p className="mt-1 text-base font-bold text-red-400">
                    -{formatBRL(metrics.paidExpensesTotal + metrics.totalFees)}
                  </p>
                  <span className="text-[10px] text-zinc-500">
                    Contas: {formatBRL(metrics.paidExpensesTotal)} | Taxas: {formatBRL(metrics.totalFees)}
                  </span>
                </div>

                <div className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/5 p-3.5">
                  <span className="text-[#D4AF37] font-semibold">(=) Saldo Líquido Pós-Gastos</span>
                  <p
                    className={`mt-1 text-base font-extrabold ${
                      metrics.overallCashBalance >= 0 ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {formatBRL(metrics.overallCashBalance)}
                  </p>
                  <span className="text-[10px] text-zinc-400">
                    O que sobra após quitar compras e contas
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-5">
                <h2 className="text-sm font-bold text-[#D4AF37] mb-3">
                  Itens com Estoque Baixo ou Zerado ({metrics.lowStockItems.length})
                </h2>
                {metrics.lowStockItems.length === 0 ? (
                  <p className="text-xs text-zinc-400">Todo o estoque está acima do limite mínimo.</p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {metrics.lowStockItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-xl border border-red-900/40 bg-red-950/20 px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-white">{item.productName}</span>
                          <span className="ml-2 text-zinc-400">({item.variationName})</span>
                        </div>
                        <span className="font-bold text-red-400">
                          Restam {item.stock} (Mín: {item.min})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-5">
                <h2 className="text-sm font-bold text-[#D4AF37] mb-3">Recebimentos por Forma de Pagamento</h2>
                {Object.keys(metrics.byPayment).length === 0 ? (
                  <p className="text-xs text-zinc-400">Nenhuma venda confirmada ainda.</p>
                ) : (
                  <div className="space-y-2">
                    {Object.entries(metrics.byPayment).map(([method, total]) => (
                      <div
                        key={method}
                        className="flex items-center justify-between rounded-xl border border-zinc-800 bg-[#09090B] px-3 py-2.5 text-xs"
                      >
                        <span className="font-semibold text-zinc-300">{method}</span>
                        <span className="font-bold text-[#D4AF37]">{formatBRL(total)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Monitoramento Automático & Relatório Diário */}
            <div className="rounded-2xl border border-[#D4AF37]/35 bg-[#121215] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
                <div>
                  <h2 className="text-sm font-bold text-[#D4AF37]">
                    Monitoramento Automático & Relatório Diário (21h00)
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    Execução diária automática na Vercel monitorando saúde do banco, vendas, estoque, contas e garantias.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={generatingReport}
                    onClick={() => handleRunDailyReport(false)}
                    className="rounded-xl border border-zinc-700 bg-[#09090B] px-3.5 py-2 text-xs font-bold text-white hover:border-[#D4AF37] disabled:opacity-50"
                  >
                    {generatingReport ? 'Monitorando...' : 'Gerar Checkup Agora'}
                  </button>
                  <button
                    type="button"
                    disabled={generatingReport}
                    onClick={() => handleRunDailyReport(true)}
                    className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    Gerar & Enviar no WhatsApp
                  </button>
                </div>
              </div>

              {dailyReports.length === 0 ? (
                <p className="text-xs text-zinc-400">
                  Clique em <strong>Gerar Checkup Agora</strong> para executar o primeiro diagnóstico completo ou aguarde o disparo automático das 21h.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <div className="lg:col-span-7 rounded-xl border border-zinc-800 bg-[#09090B] p-4">
                    <div className="mb-2 flex items-center justify-between text-[11px]">
                      <span className="font-bold text-emerald-400">
                        ● Último Boletim ({dailyReports[0].status} • {dailyReports[0].db_latency_ms}ms)
                      </span>
                      <span className="text-zinc-500">
                        Canal: {dailyReports[0].delivery_channel}
                      </span>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-zinc-200">
                      {dailyReports[0].report_text}
                    </pre>
                  </div>

                  <div className="lg:col-span-5 space-y-2">
                    <span className="block text-xs font-bold text-zinc-300">
                      Histórico de Envios ({dailyReports.length})
                    </span>
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {dailyReports.map((rep) => (
                        <div
                          key={rep.id}
                          className="flex items-center justify-between rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-[11px]"
                        >
                          <div>
                            <strong className="text-white">
                              {new Date(rep.created_at).toLocaleString('pt-BR')}
                            </strong>
                            <p className="text-zinc-400">
                              Vendas: {rep.daily_orders_count} ({formatBRL(rep.daily_revenue)}) • Alertas Estoque: {rep.low_stock_count}
                            </p>
                          </div>
                          <span className="rounded bg-emerald-950 px-2 py-0.5 font-bold text-emerald-300">
                            {rep.db_latency_ms}ms
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* ABA 2: PEDIDOS WHATSAPP                                           */}
        {/* ================================================================= */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            <h2 className="text-base font-bold text-white">Pedidos Gerados pelo Catálogo</h2>
            {orders.length === 0 ? (
              <p className="text-sm text-zinc-400">Nenhum pedido realizado até o momento.</p>
            ) : (
              orders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-zinc-800 bg-[#121215] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                    <div>
                      <span className="rounded bg-[#D4AF37]/15 px-2 py-0.5 text-xs font-bold text-[#D4AF37]">
                        #{order.order_code}
                      </span>
                      <span className="ml-2 text-sm font-bold text-white">{order.customer_name}</span>
                      {order.customer_phone && (
                        <span className="ml-2 text-xs text-zinc-400">({order.customer_phone})</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                          order.status === 'PAGO'
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                            : order.status === 'CANCELADO'
                            ? 'bg-red-950 text-red-300 border border-red-500/30'
                            : 'bg-amber-950 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {order.status.replace('_', ' ')}
                      </span>
                      <span className="text-sm font-extrabold text-[#D4AF37]">
                        {formatBRL(order.total_amount)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-zinc-300">
                    {order.items?.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-lg bg-[#09090B]/70 px-3 py-2 border border-zinc-800/70"
                      >
                        <span>
                          <strong>{item.quantity}x</strong> {item.product_name} —{' '}
                          <em className="text-zinc-400">{item.variation_name}</em>
                        </span>

                        <div className="flex items-center gap-3">
                          <span className="font-semibold">
                            {formatBRL(Number(item.unit_price) * item.quantity)}
                          </span>

                          {order.status === 'AGUARDANDO_PAGAMENTO' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteOrderItem(order, item)}
                              title="Excluir este item do pedido e devolver ao estoque"
                              className="rounded p-1 text-zinc-500 hover:bg-red-950 hover:text-red-400 transition"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-zinc-400">
                    <div>
                      Pagamento: <strong className="text-zinc-200">{order.payment_method}</strong>
                      {Number(order.payment_fee) > 0 && ` (Taxa: ${formatBRL(order.payment_fee)})`}
                      {order.notes && ` • Obs: ${order.notes}`}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {order.status === 'AGUARDANDO_PAGAMENTO' && (
                        <>
                          <button
                            onClick={() => handleOrderStatus(order, 'PAGO')}
                            className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-500"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Confirmar Pagamento
                          </button>
                          <button
                            onClick={() => handleOrderStatus(order, 'CANCELADO')}
                            className="flex items-center gap-1 rounded-lg bg-amber-900/70 px-3 py-1.5 font-bold text-amber-200 hover:bg-amber-800"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Cancelar Pedido
                          </button>
                        </>
                      )}

                      <button
                        onClick={() => handleDeleteOrder(order)}
                        title="Excluir pedido"
                        className="flex items-center gap-1 rounded-lg border border-red-900/50 bg-red-950/40 px-3 py-1.5 font-bold text-red-300 hover:bg-red-900/60"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Excluir
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* ABA 3: PRODUTOS & ESTOQUE                                         */}
        {/* ================================================================= */}
        {activeTab === 'products' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">Catálogo e Ajuste de Estoque</h2>
                <p className="text-xs text-zinc-400">
                  Clique no ícone de lápis ao lado da quantidade para ajustar o estoque manualmente.
                </p>
              </div>
              <button
                onClick={() => {
                  resetProductForm();
                  setShowProductForm(!showProductForm);
                }}
                className="flex items-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-xs font-bold text-black hover:brightness-110"
              >
                <Plus className="h-4 w-4" />
                {showProductForm ? 'Fechar Formulário' : 'Novo Produto'}
              </button>
            </div>

            {showProductForm && renderProductForm(false)}

            <div className="space-y-3">
              {products.map((prod) => (
                <div
                  key={prod.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-[#121215] p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-4">
                    <img
                      src={prod.images?.[0] || '/images/logo-ja.png'}
                      alt={prod.name}
                      className="h-16 w-16 rounded-xl object-cover border border-zinc-800"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-white">{prod.name}</h3>
                        {!prod.is_active && (
                          <span className="rounded bg-zinc-800 px-2 py-0.5 text-[10px] text-zinc-400">
                            Oculto na vitrine
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400">
                        Custo (c/ rateio): <strong className="text-zinc-200">{formatBRL(prod.cost_price)}</strong> •
                        Venda: <strong className="text-[#D4AF37]">{formatBRL(prod.promo_price || prod.sale_price)}</strong>
                      </p>

                      <div className="mt-2 flex flex-wrap gap-2">
                        {prod.variations?.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() =>
                              handleAdjustStock(
                                prod.id,
                                prod.name,
                                v.id,
                                v.variation_name,
                                Number(v.stock_quantity)
                              )
                            }
                            title="Clique para ajustar a quantidade em estoque"
                            className="flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-[#09090B] px-2.5 py-1 text-[11px] text-zinc-300 hover:border-[#D4AF37] transition"
                          >
                            <span>{v.variation_name}:</span>
                            <strong className="text-[#D4AF37]">{v.stock_quantity} un.</strong>
                            <Pencil className="h-3 w-3 text-zinc-500" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={async () => {
                        await fetch(`/api/products/${prod.id}`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ is_active: !prod.is_active }),
                        });
                        loadAllData();
                      }}
                      title={prod.is_active ? 'Ocultar da vitrine' : 'Mostrar na vitrine'}
                      className="rounded-lg border border-zinc-700 p-2 text-zinc-300 hover:border-[#D4AF37]"
                    >
                      {prod.is_active ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                    </button>

                    <button
                      onClick={async () => {
                        if (!confirm(`Excluir "${prod.name}"?`)) return;
                        const res = await fetch(`/api/products/${prod.id}`, { method: 'DELETE' });
                        if (!res.ok) {
                          const data = await res.json();
                          alert(data.error);
                        }
                        loadAllData();
                      }}
                      className="rounded-lg border border-zinc-700 p-2 text-red-400 hover:bg-red-950"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* ABA 4: FORNECEDORES & NOTAS DE COMPRA                             */}
        {/* ================================================================= */}
        {activeTab === 'suppliers' && (
          <div className="space-y-6">
            {showQuickProductModal && (
              <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
                <div className="mx-auto max-w-4xl py-6">{renderProductForm(true)}</div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-4 rounded-2xl border border-zinc-800 bg-[#121215] p-5 space-y-4 h-fit">
                <h2 className="text-sm font-bold text-[#D4AF37]">1. Cadastrar Fornecedor</h2>
                <form onSubmit={handleCreateSupplier} className="space-y-3">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Empresa / Distribuidor *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: XDistribuidora São Paulo"
                      value={supName}
                      onChange={(e) => setSupName(e.target.value)}
                      className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">Vendedor</label>
                      <input
                        type="text"
                        placeholder="Ex: João"
                        value={supContact}
                        onChange={(e) => setSupContact(e.target.value)}
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">WhatsApp</label>
                      <input
                        type="text"
                        placeholder="(11) 99999-9999"
                        value={supPhone}
                        onChange={(e) => setSupPhone(e.target.value)}
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">CNPJ / CPF</label>
                    <input
                      type="text"
                      placeholder="Opcional"
                      value={supDoc}
                      onChange={(e) => setSupDoc(e.target.value)}
                      className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-[#D4AF37] py-2.5 text-xs font-bold text-black hover:brightness-110"
                  >
                    Salvar Fornecedor
                  </button>
                </form>

                <div className="pt-4 border-t border-zinc-800 space-y-2">
                  <h3 className="text-xs font-bold text-zinc-400">Fornecedores Ativos ({suppliers.length})</h3>
                  {suppliers.length === 0 ? (
                    <p className="text-[11px] text-zinc-500">Nenhum fornecedor cadastrado.</p>
                  ) : (
                    suppliers.map((s) => (
                      <div key={s.id} className="rounded-lg border border-zinc-800 bg-[#09090B] p-2.5 text-xs">
                        <p className="font-bold text-white">{s.name}</p>
                        <p className="text-zinc-400 text-[11px]">
                          {s.contact_name} {s.phone && `• ${s.phone}`}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="lg:col-span-8 space-y-6">
                <div
                  className={`rounded-2xl border p-5 space-y-4 transition ${
                    editingInvoiceOriginalNumber
                      ? 'border-amber-400 bg-amber-950/15'
                      : 'border-[#D4AF37]/30 bg-[#121215]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                    <div>
                      <h2 className="text-sm font-bold text-[#D4AF37] flex items-center gap-2">
                        <Layers className="h-4 w-4" />
                        {editingInvoiceOriginalNumber
                          ? `Editando Nota / Pedido #${editingInvoiceOriginalNumber}`
                          : '2. Lançar Nota / Pedido de Compra em Lote'}
                      </h2>
                      <p className="text-[11px] text-zinc-400">
                        {editingInvoiceOriginalNumber
                          ? 'Adicione os itens que faltaram, altere quantidades ou ajuste o frete único da nota.'
                          : 'O frete único da nota é rateado automaticamente no custo unitário de cada produto.'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {editingInvoiceOriginalNumber && (
                        <button
                          type="button"
                          onClick={handleCancelEditInvoice}
                          className="rounded-lg border border-zinc-600 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                        >
                          Cancelar Edição
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          resetProductForm();
                          setShowQuickProductModal(true);
                        }}
                        className="flex items-center gap-1.5 rounded-lg border border-[#D4AF37] bg-[#D4AF37]/15 px-3 py-1.5 text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-black transition"
                      >
                        <Plus className="h-3.5 w-3.5" /> Cadastrar Novo Produto Agora
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1">Fornecedor</label>
                      <select
                        value={batchSupplierId}
                        onChange={(e) => setBatchSupplierId(e.target.value)}
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                      >
                        <option value="">-- Selecione --</option>
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1">
                        Nº da Nota / Pedido *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Ex: 129818"
                        value={batchOrderNumber}
                        onChange={(e) => setBatchOrderNumber(e.target.value)}
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1">
                        Frete Total da Nota (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Ex: 23,08"
                        value={batchShippingCost}
                        onChange={(e) => setBatchShippingCost(e.target.value)}
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1">
                        Observação
                      </label>
                      <input
                        type="text"
                        placeholder="Ex: Envio PAC, NF..."
                        value={batchNotes}
                        onChange={(e) => setBatchNotes(e.target.value)}
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-zinc-800 bg-[#09090B] p-3.5 space-y-3">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      Adicionar Produto / Variação na Nota
                    </span>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
                      <div className="sm:col-span-5">
                        <label className="block text-[11px] text-zinc-400 mb-1">
                          Produto e Variação *
                        </label>
                        <select
                          value={selectedVarId}
                          onChange={(e) => handleSelectVariationForBatch(e.target.value)}
                          className="w-full rounded-lg border border-zinc-800 bg-[#121215] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                        >
                          <option value="">-- Escolha o item --</option>
                          {products.map((p) =>
                            p.variations?.map((v) => (
                              <option key={v.id} value={v.id}>
                                {p.name} — {v.variation_name} (Estoque: {v.stock_quantity})
                              </option>
                            ))
                          )}
                        </select>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-zinc-400 mb-1">Qtd. *</label>
                        <input
                          type="number"
                          min="1"
                          value={itemQty}
                          onChange={(e) => setItemQty(e.target.value)}
                          className="w-full rounded-lg border border-zinc-800 bg-[#121215] px-2.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-zinc-400 mb-1">Custo Nota (R$) *</label>
                        <input
                          type="number"
                          step="0.01"
                          placeholder="0,00"
                          value={itemCost}
                          onChange={(e) => setItemCost(e.target.value)}
                          className="w-full rounded-lg border border-zinc-800 bg-[#121215] px-2.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-zinc-400 mb-1">Venda Loja (R$)</label>
                        <input
                          type="number"
                          step="0.01"
                          placeholder="Opcional"
                          value={itemSalePrice}
                          onChange={(e) => setItemSalePrice(e.target.value)}
                          className="w-full rounded-lg border border-zinc-800 bg-[#121215] px-2.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-1">
                        <button
                          type="button"
                          onClick={handleAddItemToBatch}
                          title="Incluir item na nota"
                          className="flex w-full items-center justify-center rounded-lg bg-[#D4AF37] py-2 text-xs font-bold text-black hover:brightness-110"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {batchItems.length > 0 && (
                    <form onSubmit={handleSaveBatchPurchase} className="space-y-3">
                      <div className="overflow-x-auto rounded-xl border border-zinc-800">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#09090B] text-zinc-400 border-b border-zinc-800">
                            <tr>
                              <th className="px-3 py-2">Produto / Variação</th>
                              <th className="px-3 py-2 text-center">Qtd.</th>
                              <th className="px-3 py-2 text-right">Custo Nota</th>
                              <th className="px-3 py-2 text-right">Custo Final (c/ Frete)</th>
                              <th className="px-3 py-2 text-right">Preço Venda (R$)</th>
                              <th className="px-3 py-2 text-center">Margem</th>
                              <th className="px-3 py-2 text-center">Ação</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-800/70 bg-[#09090B]/50">
                            {batchItems.map((item, idx) => {
                              const itemSub = item.quantity * item.unit_cost;
                              const proratedShip =
                                batchItemsCost > 0 ? (itemSub / batchItemsCost) * batchShipping : 0;
                              const finalUnitCost =
                                item.quantity > 0 ? item.unit_cost + proratedShip / item.quantity : item.unit_cost;
                              const marginPct =
                                item.new_sale_price > 0
                                  ? (((item.new_sale_price - finalUnitCost) / item.new_sale_price) * 100).toFixed(0)
                                  : null;

                              return (
                                <tr key={item.variation_id}>
                                  <td className="px-3 py-2 font-medium text-white">{item.label}</td>
                                  <td className="px-3 py-2 text-center">
                                    <input
                                      type="number"
                                      min="1"
                                      value={item.quantity}
                                      onChange={(e) => {
                                        const copy = [...batchItems];
                                        copy[idx].quantity = Math.max(1, Number(e.target.value));
                                        setBatchItems(copy);
                                      }}
                                      className="w-14 rounded border border-zinc-700 bg-[#121215] px-1.5 py-1 text-center text-xs font-bold text-[#D4AF37]"
                                    />
                                  </td>
                                  <td className="px-3 py-2 text-right">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={item.unit_cost}
                                      onChange={(e) => {
                                        const copy = [...batchItems];
                                        copy[idx].unit_cost = Number(e.target.value);
                                        setBatchItems(copy);
                                      }}
                                      className="w-20 rounded border border-zinc-700 bg-[#121215] px-1.5 py-1 text-right text-xs text-white"
                                    />
                                  </td>
                                  <td className="px-3 py-2 text-right font-semibold text-amber-300">
                                    {formatBRL(finalUnitCost)}
                                  </td>
                                  <td className="px-3 py-2 text-right">
                                    <input
                                      type="number"
                                      step="0.01"
                                      value={item.new_sale_price || ''}
                                      placeholder="0,00"
                                      onChange={(e) => {
                                        const copy = [...batchItems];
                                        copy[idx].new_sale_price = Number(e.target.value);
                                        setBatchItems(copy);
                                      }}
                                      className="w-20 rounded border border-zinc-700 bg-[#121215] px-1.5 py-1 text-right text-xs text-emerald-300"
                                    />
                                  </td>
                                  <td className="px-3 py-2 text-center">
                                    {marginPct !== null ? (
                                      <span
                                        className={`font-bold ${
                                          Number(marginPct) >= 30 ? 'text-emerald-400' : 'text-amber-400'
                                        }`}
                                      >
                                        {marginPct}%
                                      </span>
                                    ) : (
                                      <span className="text-zinc-600">-</span>
                                    )}
                                  </td>
                                  <td className="px-3 py-2 text-center">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setBatchItems((prev) =>
                                          prev.filter((i) => i.variation_id !== item.variation_id)
                                        )
                                      }
                                      className="text-red-400 hover:text-red-300"
                                    >
                                      <Trash2 className="h-3.5 w-3.5 inline" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#09090B] px-4 py-3 border border-zinc-800">
                        <div className="text-xs text-zinc-300 space-y-0.5">
                          <p>
                            Produtos ({batchTotalUnits} un.): <strong>{formatBRL(batchItemsCost)}</strong>
                            {batchShipping > 0 && ` + Frete Único: ${formatBRL(batchShipping)}`}
                          </p>
                          <p>
                            Total Geral da Nota:{' '}
                            <strong className="text-[#D4AF37] text-sm">{formatBRL(batchGrandTotal)}</strong>
                          </p>
                        </div>

                        <button
                          type="submit"
                          className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
                        >
                          {editingInvoiceOriginalNumber
                            ? 'Salvar Alterações na Nota e Recalcular Estoque'
                            : 'Finalizar Nota e Somar ao Estoque'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Notas e Pedidos Lançados ({groupedInvoices.length})
                      </h3>
                      <p className="text-[11px] text-zinc-400">
                        Edite uma nota para corrigir itens ou envie para Contas a Pagar se foi parcelada.
                      </p>
                    </div>

                    <div className="relative w-full sm:w-64">
                      <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                      <input
                        type="text"
                        value={batchFilter}
                        onChange={(e) => setBatchFilter(e.target.value)}
                        placeholder="Filtrar por nº da nota ou produto..."
                        className="w-full rounded-lg border border-zinc-800 bg-[#09090B] py-1.5 pl-8 pr-3 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                  </div>

                  {groupedInvoices.length === 0 ? (
                    <p className="text-xs text-zinc-500">Nenhuma nota encontrada.</p>
                  ) : (
                    <div className="space-y-4">
                      {groupedInvoices.map((inv) => (
                        <div
                          key={inv.order_number}
                          className="rounded-xl border border-zinc-800 bg-[#09090B] p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="flex items-center gap-1 rounded bg-[#D4AF37]/15 border border-[#D4AF37]/40 px-2.5 py-0.5 text-xs font-bold text-[#D4AF37]">
                                <FileText className="h-3.5 w-3.5" /> Nota #{inv.order_number}
                              </span>
                              <span className="text-xs font-semibold text-white">{inv.supplier_name}</span>
                              <span className="text-[11px] text-zinc-500">
                                - {new Date(inv.entry_date).toLocaleDateString('pt-BR')}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleSendInvoiceToPayables(inv)}
                                title="Gerar título no Contas a Pagar"
                                className="flex items-center gap-1 rounded-lg border border-zinc-700 px-2.5 py-1 text-[11px] text-zinc-300 hover:border-[#D4AF37] hover:text-[#D4AF37]"
                              >
                                <Receipt className="h-3 w-3" /> Gerar Conta
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStartEditInvoice(inv)}
                                className="flex items-center gap-1 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 px-2.5 py-1 text-[11px] font-bold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-black transition"
                              >
                                <Pencil className="h-3 w-3" /> Editar Nota
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteInvoice(inv.order_number)}
                                title="Excluir nota inteira"
                                className="rounded-lg border border-zinc-800 p-1.5 text-red-400 hover:bg-red-950"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1.5 text-xs">
                            {inv.items.map((item) => {
                              const itemSub = Number(item.total_cost);
                              const itemProratedFreight =
                                inv.items_subtotal > 0
                                  ? (itemSub / inv.items_subtotal) * inv.shipping_cost
                                  : 0;
                              const realUnit =
                                item.quantity > 0
                                  ? Number(item.unit_cost) + itemProratedFreight / item.quantity
                                  : Number(item.unit_cost);

                              return (
                                <div
                                  key={item.id}
                                  className="flex flex-wrap items-center justify-between gap-2 text-zinc-300"
                                >
                                  <span>
                                    <strong className="text-emerald-400">+{item.quantity}x</strong>{' '}
                                    {item.product_name} ({item.variation_name})
                                  </span>
                                  <span className="text-[11px] text-zinc-400">
                                    Nota: {formatBRL(item.unit_cost)}
                                    {inv.shipping_cost > 0 && (
                                      <span className="text-amber-300">
                                        {' '}
                                        - C/ Frete: {formatBRL(realUnit)}/un.
                                      </span>
                                    )}
                                    {' • '}Subtotal: <strong className="text-white">{formatBRL(itemSub)}</strong>
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-2 text-[11px] text-zinc-400">
                            <span>{inv.notes ? `Obs: ${inv.notes}` : 'Sem observações'}</span>
                            <div className="text-right">
                              <span>Produtos: {formatBRL(inv.items_subtotal)}</span>
                              {inv.shipping_cost > 0 && (
                                <span> + Frete Nota: {formatBRL(inv.shipping_cost)}</span>
                              )}
                              <span className="ml-2 text-xs font-extrabold text-[#D4AF37]">
                                Total Nota: {formatBRL(inv.grand_total)}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* ABA 5: CONTAS A PAGAR & DESPESAS                                  */}
        {/* ================================================================= */}
        {activeTab === 'expenses' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Formulário de Nova Conta a Pagar */}
            <div className="lg:col-span-4 rounded-2xl border border-[#D4AF37]/30 bg-[#121215] p-5 space-y-4 h-fit">
              <div>
                <h2 className="text-sm font-bold text-[#D4AF37]">Lançar Conta / Despesa</h2>
                <p className="text-[11px] text-zinc-400">
                  Registre boletos, anúncios, embalagens, fretes ou parcelas para abater no financeiro.
                </p>
              </div>

              <form onSubmit={handleCreateExpense} className="space-y-3">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Descrição *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Boleto XDistribuidora Parcela 1/2"
                    value={expDesc}
                    onChange={(e) => setExpDesc(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Categoria</label>
                    <select
                      value={expCategory}
                      onChange={(e) => setExpCategory(e.target.value)}
                      className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-2.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                    >
                      <option value="Fornecedor / Mercadoria">Fornecedor / Mercadoria</option>
                      <option value="Embalagens & Brindes">Embalagens & Brindes</option>
                      <option value="Tráfego Pago / Anúncios">Tráfego Pago / Anúncios</option>
                      <option value="Frete / Motoboy">Frete / Motoboy</option>
                      <option value="Sistema / Internet">Sistema / Internet</option>
                      <option value="Outros Gastos">Outros Gastos</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Fornecedor (Opcional)</label>
                    <select
                      value={expSupplierId}
                      onChange={(e) => setExpSupplierId(e.target.value)}
                      className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-2.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                    >
                      <option value="">-- Nenhum --</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Valor (R$) *</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="0,00"
                      value={expAmount}
                      onChange={(e) => setExpAmount(e.target.value)}
                      className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Vencimento *</label>
                    <input
                      type="date"
                      required
                      value={expDueDate}
                      onChange={(e) => setExpDueDate(e.target.value)}
                      className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Situação Inicial</label>
                  <select
                    value={expStatus}
                    onChange={(e) => setExpStatus(e.target.value as 'PENDENTE' | 'PAGO')}
                    className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="PENDENTE">A Pagar (Pendente)</option>
                    <option value="PAGO">Já Pago</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Observação</label>
                  <input
                    type="text"
                    placeholder="Chave Pix, código de barras..."
                    value={expNotes}
                    onChange={(e) => setExpNotes(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#D4AF37] py-2.5 text-xs font-bold text-black hover:brightness-110"
                >
                  Salvar Conta
                </button>
              </form>
            </div>

            {/* Lista de Contas a Pagar e Pagas */}
            <div className="lg:col-span-8 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-amber-800/40 bg-[#121215] p-4">
                  <span className="text-xs text-zinc-400">Total Pendente a Pagar</span>
                  <p className="mt-1 text-xl font-extrabold text-amber-400">
                    {formatBRL(metrics.pendingExpensesTotal)}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-800/40 bg-[#121215] p-4">
                  <span className="text-xs text-zinc-400">Total de Contas Já Pagas</span>
                  <p className="mt-1 text-xl font-extrabold text-emerald-400">
                    {formatBRL(metrics.paidExpensesTotal)}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Controle de Contas ({expenses.length})</h3>

                {expenses.length === 0 ? (
                  <p className="text-xs text-zinc-500">Nenhuma conta lançada ainda.</p>
                ) : (
                  <div className="space-y-2.5">
                    {expenses.map((exp) => {
                      const isOverdue =
                        exp.status === 'PENDENTE' &&
                        new Date(exp.due_date) < new Date(new Date().toISOString().slice(0, 10));

                      return (
                        <div
                          key={exp.id}
                          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                            exp.status === 'PAGO'
                              ? 'border-zinc-800 bg-[#09090B]/60 opacity-80'
                              : isOverdue
                              ? 'border-red-500/50 bg-red-950/20'
                              : 'border-zinc-800 bg-[#09090B]'
                          }`}
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                  exp.status === 'PAGO'
                                    ? 'bg-emerald-950 text-emerald-300'
                                    : isOverdue
                                    ? 'bg-red-900 text-red-200'
                                    : 'bg-amber-950 text-amber-300'
                                }`}
                              >
                                {exp.status === 'PAGO'
                                  ? 'PAGO'
                                  : isOverdue
                                  ? 'VENCIDA'
                                  : 'A PAGAR'}
                              </span>
                              <span className="font-bold text-white">{exp.description}</span>
                            </div>
                            <p className="mt-1 text-[11px] text-zinc-400">
                              Categoria: {exp.category}
                              {exp.supplier_name && ` • Fornecedor: ${exp.supplier_name}`}
                              {' • '}Vencimento:{' '}
                              <strong className="text-zinc-200">
                                {new Date(exp.due_date).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}
                              </strong>
                              {exp.notes && ` • ${exp.notes}`}
                            </p>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-sm font-extrabold text-[#D4AF37]">
                              {formatBRL(exp.amount)}
                            </span>

                            {exp.status === 'PENDENTE' ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await fetch('/api/expenses', {
                                    method: 'PATCH',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ id: exp.id, status: 'PAGO' }),
                                  });
                                  loadAllData();
                                }}
                                className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Pagar
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={async () => {
                                  await fetch('/api/expenses', {
                                    method: 'PATCH',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ id: exp.id, status: 'PENDENTE' }),
                                  });
                                  loadAllData();
                                }}
                                title="Estornar para pendente"
                                className="rounded-lg border border-zinc-700 p-1.5 text-zinc-400 hover:text-white"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={async () => {
                                if (!confirm('Excluir esta conta?')) return;
                                await fetch(`/api/expenses?id=${exp.id}`, { method: 'DELETE' });
                                loadAllData();
                              }}
                              className="rounded-lg border border-zinc-800 p-1.5 text-red-400 hover:bg-red-950"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* ABA 6: GARANTIA & REMESSA PARA FORNECEDOR (RMA)                   */}
        {/* ================================================================= */}
        {activeTab === 'warranties' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Formulário de Registro de Devolução do Cliente */}
            <div className="lg:col-span-4 rounded-2xl border border-[#D4AF37]/30 bg-[#121215] p-5 space-y-4 h-fit">
              <div>
                <h2 className="text-sm font-bold text-[#D4AF37]">Registrar Devolução / Garantia</h2>
                <p className="text-[11px] text-zinc-400">
                  A peça com defeito fica separada do estoque bom até ser enviada e reposta pelo fornecedor.
                </p>
              </div>

              <form onSubmit={handleCreateWarranty} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Nome do Cliente *</label>
                    <input
                      type="text"
                      required
                      placeholder="Ex: Carlos Silva"
                      value={warCustomerName}
                      onChange={(e) => setWarCustomerName(e.target.value)}
                      className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">WhatsApp Cliente</label>
                    <input
                      type="text"
                      placeholder="(22) 99999-9999"
                      value={warCustomerPhone}
                      onChange={(e) => setWarCustomerPhone(e.target.value)}
                      className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Produto e Variação *</label>
                  <select
                    required
                    value={warVarId}
                    onChange={(e) => setWarVarId(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="">-- Selecione o produto --</option>
                    {products.map((p) =>
                      p.variations?.map((v) => (
                        <option key={v.id} value={v.id}>
                          {p.name} — {v.variation_name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-[11px] text-zinc-400 mb-1">
                      Fornecedor de Destino (Remessa)
                    </label>
                    <select
                      value={warSupplierId}
                      onChange={(e) => setWarSupplierId(e.target.value)}
                      className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-2.5 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                    >
                      <option value="">-- Selecione --</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Qtd. *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={warQty}
                      onChange={(e) => setWarQty(e.target.value)}
                      className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Solução dada ao Cliente *</label>
                  <select
                    value={warResolution}
                    onChange={(e) => setWarResolution(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="TROCA_IMEDIATA">
                      Troca Imediata (Entreguei 1 peça nova do estoque)
                    </option>
                    <option value="AGUARDANDO_FORNECEDOR">
                      Cliente aguardando troca pelo fornecedor
                    </option>
                    <option value="ESTORNO">Devolvi o dinheiro ao cliente</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Defeito Relatado *</label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Ex: Tela não liga / não carrega..."
                    value={warDefect}
                    onChange={(e) => setWarDefect(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Nº Pedido / Observação</label>
                  <input
                    type="text"
                    placeholder="Ex: Pedido #JA-1234, caixa completa..."
                    value={warOrderCode}
                    onChange={(e) => setWarOrderCode(e.target.value)}
                    className="w-full rounded-lg border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#D4AF37] py-2.5 text-xs font-bold text-black hover:brightness-110"
                >
                  Registrar Garantia
                </button>
              </form>
            </div>

            {/* Coluna Direita: Lotes Prontos p/ Remessa ao Fornecedor + Histórico */}
            <div className="lg:col-span-8 space-y-6">
              {/* Resumo Agrupado por Fornecedor com Envio em Lote */}
              {warrantiesBySupplier.length > 0 && (
                <div className="rounded-2xl border border-amber-500/40 bg-amber-950/15 p-5 space-y-3">
                  <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                    <Send className="h-4 w-4" />
                    Peças Aguardando Remessa ao Fornecedor (Agrupado)
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {warrantiesBySupplier.map(([supName, list]) => {
                      const totalPieces = list.reduce((acc, i) => acc + Number(i.quantity), 0);
                      return (
                        <div
                          key={supName}
                          className="rounded-xl border border-zinc-800 bg-[#09090B] p-3.5 text-xs space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <strong className="text-white">{supName}</strong>
                            <span className="rounded bg-amber-500/20 px-2 py-0.5 font-bold text-amber-300">
                              {totalPieces} {totalPieces === 1 ? 'peça' : 'peças'}
                            </span>
                          </div>
                          {list.map((item) => (
                            <p key={item.id} className="text-[11px] text-zinc-400">
                              - #{item.rma_code}: {item.quantity}x {item.product_name} ({item.variation_name})
                            </p>
                          ))}
                          <button
                            type="button"
                            onClick={async () => {
                              const code = prompt(
                                `Enviar todas as ${totalPieces} peças juntas para ${supName}.\n\nDigite o código de rastreio do pacote (opcional):`,
                                ''
                              );
                              if (code === null) return;
                              await fetch('/api/warranties', {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  action: 'SEND_SUPPLIER_BATCH',
                                  ids: list.map((i) => i.id),
                                  supplier_tracking: code.trim(),
                                }),
                              });
                              loadAllData();
                            }}
                            className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 py-2 text-[11px] font-bold text-white hover:bg-blue-500"
                          >
                            <Send className="h-3 w-3" /> Enviar Pacote Completo ({totalPieces} un.)
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Lista Completa de Chamados de Garantia */}
              <div className="rounded-2xl border border-zinc-800 bg-[#121215] p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">
                  Acompanhamento de Garantias e Remessas ({warranties.length})
                </h3>

                {warranties.length === 0 ? (
                  <p className="text-xs text-zinc-500">Nenhuma garantia registrada até o momento.</p>
                ) : (
                  <div className="space-y-3">
                    {warranties.map((w) => (
                      <div
                        key={w.id}
                        className="rounded-xl border border-zinc-800 bg-[#09090B] p-4 space-y-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-[#D4AF37]/15 px-2 py-0.5 font-bold text-[#D4AF37]">
                              #{w.rma_code}
                            </span>
                            <strong className="text-white">
                              {w.quantity}x {w.product_name} ({w.variation_name})
                            </strong>
                          </div>

                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              w.status === 'RECEBIDO_CLIENTE'
                                ? 'bg-amber-950 text-amber-300 border border-amber-500/30'
                                : w.status === 'ENVIADO_FORNECEDOR'
                                ? 'bg-blue-950 text-blue-300 border border-blue-500/30'
                                : w.status === 'REENVIO_FORNECEDOR'
                                ? 'bg-purple-950 text-purple-300 border border-purple-500/30'
                                : 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                            }`}
                          >
                            {w.status === 'RECEBIDO_CLIENTE'
                              ? 'AGUARDANDO REMESSA'
                              : w.status === 'ENVIADO_FORNECEDOR'
                              ? 'ENVIADO AO FORNECEDOR'
                              : w.status === 'REENVIO_FORNECEDOR'
                              ? 'REENVIO EM TRÂNSITO'
                              : w.status === 'RESOLVIDO_ESTOQUE'
                              ? 'REPOSTO NO ESTOQUE'
                              : 'ENCERRADO C/ CRÉDITO'}
                          </span>
                        </div>

                        <p className="text-zinc-300">
                          Cliente: <strong>{w.customer_name}</strong>
                          {w.customer_phone && ` (${w.customer_phone})`}
                          {' • '}Fornecedor:{' '}
                          <strong className="text-[#D4AF37]">{w.supplier_name || 'Não definido'}</strong>
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                          <p>
                            Defeito: <span className="text-zinc-200">{w.defect_description}</span>
                            {w.supplier_tracking && ` • Rastreio Ida: ${w.supplier_tracking}`}
                            {w.return_tracking && ` • Rastreio Volta: ${w.return_tracking}`}
                          </p>

                          <button
                            type="button"
                            onClick={async () => {
                              const newIda = prompt(
                                `Editar Rastreio de IDA (envio ao fornecedor) para #${w.rma_code}:`,
                                w.supplier_tracking || ''
                              );
                              if (newIda === null) return;
                              const newVolta = prompt(
                                `Editar Rastreio de VOLTA (reenvio do fornecedor) para #${w.rma_code}:`,
                                w.return_tracking || ''
                              );
                              if (newVolta === null) return;

                              await fetch('/api/warranties', {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  id: w.id,
                                  action: 'UPDATE_TRACKING',
                                  supplier_tracking: newIda.trim() || 'Sem código informado',
                                  return_tracking: newVolta.trim(),
                                }),
                              });
                              loadAllData();
                            }}
                            title="Editar códigos de rastreio"
                            className="flex items-center gap-1 rounded border border-zinc-700 px-2 py-0.5 text-[10px] text-zinc-300 hover:border-[#D4AF37] hover:text-[#D4AF37]"
                          >
                            <Pencil className="h-2.5 w-2.5" /> Editar Rastreio
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                          <span className="text-[10px] text-zinc-500">
                            Aberto em {new Date(w.created_at).toLocaleDateString('pt-BR')}
                          </span>

                          <div className="flex flex-wrap gap-2">
                            {w.status === 'RECEBIDO_CLIENTE' && (
                              <button
                                type="button"
                                onClick={() => handleWarrantyAction(w, 'SEND_SUPPLIER')}
                                className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-500"
                              >
                                <Send className="h-3 w-3" /> Enviar p/ Fornecedor
                              </button>
                            )}

                            {w.status === 'ENVIADO_FORNECEDOR' && (
                              <button
                                type="button"
                                onClick={() => handleWarrantyAction(w, 'RETURN_SHIPPED')}
                                className="flex items-center gap-1 rounded-lg bg-purple-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-purple-500"
                              >
                                <Truck className="h-3 w-3" /> Registrar Reenvio
                              </button>
                            )}

                            {!w.status.startsWith('RESOLVIDO') && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleWarrantyAction(w, 'RESOLVE_STOCK')}
                                  className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                                >
                                  <CheckCircle2 className="h-3 w-3" /> Chegou (+Estoque)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleWarrantyAction(w, 'RESOLVE_CREDIT')}
                                  className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-[11px] text-zinc-300 hover:border-[#D4AF37]"
                                >
                                  Fornecedor Deu Crédito
                                </button>
                              </>
                            )}

                            <button
                              type="button"
                              onClick={async () => {
                                if (!confirm('Excluir este registro de garantia?')) return;
                                await fetch(`/api/warranties?id=${w.id}`, { method: 'DELETE' });
                                loadAllData();
                              }}
                              className="rounded-lg border border-zinc-800 p-1.5 text-red-400 hover:bg-red-950"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}