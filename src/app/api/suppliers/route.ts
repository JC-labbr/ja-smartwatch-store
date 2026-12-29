import { sql } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const suppliers = await sql`SELECT * FROM suppliers ORDER BY name ASC`;
    const entries = await sql`
      SELECT se.*, s.name AS supplier_name, pv.variation_name, pv.product_id,
             p.name AS product_name, p.sale_price, p.promo_price
      FROM stock_entries se
      LEFT JOIN suppliers s ON se.supplier_id = s.id
      JOIN product_variations pv ON se.variation_id = pv.id
      JOIN products p ON pv.product_id = p.id
      ORDER BY se.entry_date DESC, se.id ASC
      LIMIT 300
    `;
    return NextResponse.json({ suppliers, entries });
  } catch (error) {
    console.error('Erro ao buscar fornecedores:', error);
    return NextResponse.json({ error: 'Erro ao buscar fornecedores.' }, { status: 500 });
  }
}

// Helper para gravar os itens de uma nota, aplicar rateio de frete e atualizar estoque/custos
async function saveInvoiceItems({
  supplier_id,
  order_number,
  shipping_cost,
  notes,
  items,
  entry_date,
}: {
  supplier_id: number | null;
  order_number: string;
  shipping_cost: number;
  notes: string;
  items: { variation_id: number; quantity: number; unit_cost: number; new_sale_price?: number }[];
  entry_date?: string;
}) {
  const itemsSubtotal = items.reduce(
    (acc, item) => acc + Number(item.quantity) * Number(item.unit_cost),
    0
  );

  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx];
    const qty = Number(item.quantity);
    const unitCost = Number(item.unit_cost);
    const totalCost = qty * unitCost;

    // Rateio proporcional do frete único da nota pelo valor de cada item
    const itemProratedShipping =
      itemsSubtotal > 0 ? (totalCost / itemsSubtotal) * shipping_cost : 0;
    const realUnitCostWithFreight = qty > 0 ? unitCost + itemProratedShipping / qty : unitCost;

    // Grava o frete total no primeiro registro da nota para manter o total exato da nota
    const rowShipping = idx === 0 ? shipping_cost : 0;

    if (entry_date) {
      await sql`
        INSERT INTO stock_entries (
          supplier_id, order_number, variation_id, quantity, unit_cost, total_cost, shipping_cost, notes, entry_date
        ) VALUES (
          ${supplier_id}, ${order_number}, ${Number(item.variation_id)},
          ${qty}, ${unitCost}, ${totalCost}, ${rowShipping}, ${notes}, ${entry_date}
        )
      `;
    } else {
      await sql`
        INSERT INTO stock_entries (
          supplier_id, order_number, variation_id, quantity, unit_cost, total_cost, shipping_cost, notes
        ) VALUES (
          ${supplier_id}, ${order_number}, ${Number(item.variation_id)},
          ${qty}, ${unitCost}, ${totalCost}, ${rowShipping}, ${notes}
        )
      `;
    }

    // Soma quantidade ao estoque da variação
    await sql`
      UPDATE product_variations
      SET stock_quantity = stock_quantity + ${qty}
      WHERE id = ${Number(item.variation_id)}
    `;

    // Atualiza o preço de custo do produto com o Custo Real (já incluindo o frete rateado)
    if (realUnitCostWithFreight > 0) {
      if (item.new_sale_price && Number(item.new_sale_price) > 0) {
        await sql`
          UPDATE products
          SET cost_price = ${Number(realUnitCostWithFreight.toFixed(2))},
              sale_price = ${Number(item.new_sale_price)},
              updated_at = CURRENT_TIMESTAMP
          WHERE id = (SELECT product_id FROM product_variations WHERE id = ${Number(item.variation_id)})
        `;
      } else {
        await sql`
          UPDATE products
          SET cost_price = ${Number(realUnitCostWithFreight.toFixed(2))},
              updated_at = CURRENT_TIMESTAMP
          WHERE id = (SELECT product_id FROM product_variations WHERE id = ${Number(item.variation_id)})
        `;
      }
    }
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Lançar nova Nota / Pedido de Compra em Lote
    if (body.action === 'BATCH_STOCK_ENTRY') {
      const { supplier_id, order_number, shipping_cost, notes, items } = body;

      if (!Array.isArray(items) || items.length === 0) {
        return NextResponse.json({ error: 'Adicione pelo menos 1 item à nota.' }, { status: 400 });
      }

      const cleanOrderNumber = (order_number || '').trim() || `NOTA-${Date.now().toString().slice(-6)}`;

      await saveInvoiceItems({
        supplier_id: supplier_id ? Number(supplier_id) : null,
        order_number: cleanOrderNumber,
        shipping_cost: Number(shipping_cost || 0),
        notes: notes || '',
        items,
      });

      return NextResponse.json(
        { message: `Nota/Pedido ${cleanOrderNumber} lançada com sucesso!`, order_number: cleanOrderNumber },
        { status: 201 }
      );
    }

    // Cadastro de novo fornecedor
    const { name, contact_name, phone, document, notes } = body;
    const [supplier] = await sql`
      INSERT INTO suppliers (name, contact_name, phone, document, notes)
      VALUES (${name}, ${contact_name || ''}, ${phone || ''}, ${document || ''}, ${notes || ''})
      RETURNING *
    `;

    return NextResponse.json(supplier, { status: 201 });
  } catch (error) {
    console.error('Erro ao salvar registro:', error);
    return NextResponse.json({ error: 'Erro ao salvar registro.' }, { status: 500 });
  }
}

// Editar uma Nota / Pedido Completo (estorna lançamentos antigos da nota e grava os novos corrigidos)
export async function PUT(request: Request) {
  try {
    const { original_order_number, order_number, supplier_id, shipping_cost, notes, items } =
      await request.json();

    if (!original_order_number) {
      return NextResponse.json({ error: 'Número original da nota não informado.' }, { status: 400 });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'A nota precisa ter pelo menos 1 item.' }, { status: 400 });
    }

    // 1. Busca todos os registros atuais dessa nota para estornar o estoque anterior
    const oldEntries = await sql`
      SELECT * FROM stock_entries WHERE order_number = ${original_order_number}
    `;

    const preservedDate = oldEntries[0]?.entry_date
      ? new Date(oldEntries[0].entry_date).toISOString()
      : undefined;

    for (const old of oldEntries) {
      await sql`
        UPDATE product_variations
        SET stock_quantity = GREATEST(0, stock_quantity - ${Number(old.quantity)})
        WHERE id = ${old.variation_id}
      `;
    }

    // 2. Remove os registros antigos da nota
    await sql`DELETE FROM stock_entries WHERE order_number = ${original_order_number}`;

    // 3. Regrava a nota completa (com novos itens, frete único e rateio atualizado)
    const cleanNewNumber = (order_number || '').trim() || original_order_number;

    await saveInvoiceItems({
      supplier_id: supplier_id ? Number(supplier_id) : null,
      order_number: cleanNewNumber,
      shipping_cost: Number(shipping_cost || 0),
      notes: notes || '',
      items,
      entry_date: preservedDate,
    });

    return NextResponse.json({ message: `Nota ${cleanNewNumber} atualizada com sucesso!` });
  } catch (error) {
    console.error('Erro ao atualizar nota:', error);
    return NextResponse.json({ error: 'Erro ao atualizar nota.' }, { status: 500 });
  }
}

// Excluir uma Nota inteira (estornando todo o estoque dela)
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const orderNumber = searchParams.get('order_number');
    if (!orderNumber) {
      return NextResponse.json({ error: 'Número da nota não informado.' }, { status: 400 });
    }

    const entries = await sql`SELECT * FROM stock_entries WHERE order_number = ${orderNumber}`;
    for (const entry of entries) {
      await sql`
        UPDATE product_variations
        SET stock_quantity = GREATEST(0, stock_quantity - ${Number(entry.quantity)})
        WHERE id = ${entry.variation_id}
      `;
    }

    await sql`DELETE FROM stock_entries WHERE order_number = ${orderNumber}`;
    return NextResponse.json({ message: `Nota ${orderNumber} excluída e estoque estornado!` });
  } catch (error) {
    console.error('Erro ao excluir nota:', error);
    return NextResponse.json({ error: 'Erro ao excluir nota.' }, { status: 500 });
  }
}