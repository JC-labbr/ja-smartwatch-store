import { sql } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const orders = await sql`
      SELECT 
        o.*,
        COALESCE(
          (SELECT json_agg(oi.*) FROM order_items oi WHERE oi.order_id = o.id), '[]'
        ) AS items
      FROM orders o
      ORDER BY o.created_at DESC
    `;
    return NextResponse.json(orders);
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao listar pedidos.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { customer_name, customer_phone, payment_method, notes, items } = await request.json();

    if (!items || items.length === 0) {
      return NextResponse.json({ error: 'Carrinho vazio.' }, { status: 400 });
    }

    let totalAmount = 0;
    let totalCost = 0;
    const validatedItems = [];

    // 1. Valida estoque atual de cada variação antes de confirmar
    for (const item of items) {
      const [variation] = await sql`
        SELECT pv.id, pv.variation_name, pv.stock_quantity, pv.extra_price,
               p.name AS product_name, p.sale_price, p.promo_price, p.cost_price
        FROM product_variations pv
        JOIN products p ON pv.product_id = p.id
        WHERE pv.id = ${item.variation_id}
      `;

      if (!variation) {
        return NextResponse.json({ error: `Variação não encontrada.` }, { status: 404 });
      }

      if (variation.stock_quantity < item.quantity) {
        return NextResponse.json(
          { error: `Estoque insuficiente para "${variation.product_name} (${variation.variation_name})". Restam ${variation.stock_quantity}.` },
          { status: 400 }
        );
      }

      const basePrice = Number(variation.promo_price || variation.sale_price);
      const unitPrice = basePrice + Number(variation.extra_price || 0);
      const unitCost = Number(variation.cost_price);

      totalAmount += unitPrice * item.quantity;
      totalCost += unitCost * item.quantity;

      validatedItems.push({
        variation_id: variation.id,
        product_name: variation.product_name,
        variation_name: variation.variation_name,
        quantity: item.quantity,
        unit_price: unitPrice,
        unit_cost: unitCost,
      });
    }

    // 2. Gera código único do pedido (ex: JA-4821)
    const orderCode = `JA-${Math.floor(1000 + Math.random() * 9000)}`;

    const [order] = await sql`
      INSERT INTO orders (
        order_code, customer_name, customer_phone, status, payment_method, total_amount, total_cost, notes
      ) VALUES (
        ${orderCode}, ${customer_name}, ${customer_phone || ''}, 'AGUARDANDO_PAGAMENTO',
        ${payment_method || 'PIX'}, ${totalAmount}, ${totalCost}, ${notes || ''}
      )
      RETURNING *
    `;

    // 3. Insere itens e deduz automaticamente do estoque da variação
    for (const item of validatedItems) {
      await sql`
        INSERT INTO order_items (
          order_id, variation_id, product_name, variation_name, quantity, unit_price, unit_cost
        ) VALUES (
          ${order.id}, ${item.variation_id}, ${item.product_name},
          ${item.variation_name}, ${item.quantity}, ${item.unit_price}, ${item.unit_cost}
        )
      `;

      await sql`
        UPDATE product_variations
        SET stock_quantity = stock_quantity - ${item.quantity}
        WHERE id = ${item.variation_id}
      `;
    }

    return NextResponse.json({ order, items: validatedItems }, { status: 201 });
  } catch (error) {
    console.error('Erro ao gerar pedido:', error);
    return NextResponse.json({ error: 'Erro ao processar pedido.' }, { status: 500 });
  }
}
// Excluir um item específico de um pedido (devolvendo ao estoque) ou excluir o pedido inteiro
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get('order_id');
    const itemId = searchParams.get('item_id');

    if (!orderId) {
      return NextResponse.json({ error: 'ID do pedido não informado.' }, { status: 400 });
    }

    const [order] = await sql`SELECT * FROM orders WHERE id = ${Number(orderId)}`;
    if (!order) {
      return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 });
    }

    // Caso 1: Remover apenas UM item do pedido
    if (itemId) {
      const [item] = await sql`
        SELECT * FROM order_items WHERE id = ${Number(itemId)} AND order_id = ${Number(orderId)}
      `;
      if (!item) {
        return NextResponse.json({ error: 'Item não encontrado.' }, { status: 404 });
      }

      // Devolve o item ao estoque se o pedido ainda não estava cancelado
      if (order.status !== 'CANCELADO') {
        await sql`
          UPDATE product_variations
          SET stock_quantity = stock_quantity + ${Number(item.quantity)}
          WHERE id = ${item.variation_id}
        `;
      }

      await sql`DELETE FROM order_items WHERE id = ${Number(itemId)}`;

      // Verifica se sobraram outros itens no pedido
      const remainingItems = await sql`SELECT * FROM order_items WHERE order_id = ${Number(orderId)}`;
      if (remainingItems.length === 0) {
        await sql`DELETE FROM orders WHERE id = ${Number(orderId)}`;
        return NextResponse.json({ message: 'Último item removido e pedido excluído.' });
      }

      // Recalcula o valor total e o custo total do pedido
      const newTotalAmount = remainingItems.reduce(
        (acc, i) => acc + Number(i.unit_price) * Number(i.quantity),
        0
      );
      const newTotalCost = remainingItems.reduce(
        (acc, i) => acc + Number(i.unit_cost) * Number(i.quantity),
        0
      );

      await sql`
        UPDATE orders
        SET total_amount = ${newTotalAmount}, total_cost = ${newTotalCost}, updated_at = CURRENT_TIMESTAMP
        WHERE id = ${Number(orderId)}
      `;

      return NextResponse.json({ message: 'Item removido do pedido e devolvido ao estoque!' });
    }

    // Caso 2: Excluir o pedido inteiro
    if (order.status !== 'CANCELADO') {
      const items = await sql`SELECT * FROM order_items WHERE order_id = ${Number(orderId)}`;
      for (const item of items) {
        await sql`
          UPDATE product_variations
          SET stock_quantity = stock_quantity + ${Number(item.quantity)}
          WHERE id = ${item.variation_id}
        `;
      }
    }

    await sql`DELETE FROM orders WHERE id = ${Number(orderId)}`;
    return NextResponse.json({ message: 'Pedido excluído com sucesso!' });
  } catch (error) {
    console.error('Erro ao excluir item/pedido:', error);
    return NextResponse.json({ error: 'Erro ao excluir.' }, { status: 500 });
  }
}
// Atualizar status do pedido (PAGO ou CANCELADO com estorno de estoque)
export async function PATCH(request: Request) {
  try {
    const { order_id, status, payment_method, payment_fee } = await request.json();

    const [currentOrder] = await sql`SELECT * FROM orders WHERE id = ${order_id}`;
    if (!currentOrder) {
      return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 });
    }

    // Se estiver cancelando um pedido que não estava cancelado, devolve ao estoque
    if (status === 'CANCELADO' && currentOrder.status !== 'CANCELADO') {
      const items = await sql`SELECT * FROM order_items WHERE order_id = ${order_id}`;
      for (const item of items) {
        await sql`
          UPDATE product_variations
          SET stock_quantity = stock_quantity + ${item.quantity}
          WHERE id = ${item.variation_id}
        `;
      }
    }

    await sql`
      UPDATE orders
      SET status = ${status},
          payment_method = COALESCE(${payment_method || null}, payment_method),
          payment_fee = COALESCE(${payment_fee !== undefined ? Number(payment_fee) : null}, payment_fee),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${order_id}
    `;

    return NextResponse.json({ message: 'Status atualizado com sucesso.' });
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao atualizar pedido.' }, { status: 500 });
  }
}