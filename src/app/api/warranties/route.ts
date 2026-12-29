import { sql } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const warranties = await sql`
      SELECT w.*,
             s.name AS supplier_name,
             s.phone AS supplier_phone,
             pv.variation_name,
             p.name AS product_name
      FROM warranty_returns w
      LEFT JOIN suppliers s ON w.supplier_id = s.id
      LEFT JOIN product_variations pv ON w.variation_id = pv.id
      LEFT JOIN products p ON pv.product_id = p.id
      ORDER BY
        CASE WHEN w.status LIKE 'RESOLVIDO%' THEN 1 ELSE 0 END,
        w.created_at DESC
    `;
    return NextResponse.json(warranties);
  } catch (error) {
    console.error('Erro ao buscar garantias:', error);
    return NextResponse.json({ error: 'Erro ao buscar garantias.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const {
      customer_name,
      customer_phone,
      order_code,
      variation_id,
      supplier_id,
      quantity,
      defect_description,
      customer_resolution,
      notes,
    } = await request.json();

    if (!customer_name || !variation_id || !defect_description) {
      return NextResponse.json(
        { error: 'Informe cliente, produto/variação e o defeito relatado.' },
        { status: 400 }
      );
    }

    const qty = Math.max(1, Number(quantity || 1));
    const rmaCode = `GAR-${Date.now().toString().slice(-5)}`;

    if (customer_resolution === 'TROCA_IMEDIATA') {
      await sql`
        UPDATE product_variations
        SET stock_quantity = GREATEST(0, stock_quantity - ${qty})
        WHERE id = ${Number(variation_id)}
      `;
    }

    const [created] = await sql`
      INSERT INTO warranty_returns (
        rma_code, customer_name, customer_phone, order_code,
        variation_id, supplier_id, quantity, defect_description,
        customer_resolution, status, notes
      ) VALUES (
        ${rmaCode},
        ${customer_name},
        ${customer_phone || ''},
        ${order_code || ''},
        ${Number(variation_id)},
        ${supplier_id ? Number(supplier_id) : null},
        ${qty},
        ${defect_description},
        ${customer_resolution || 'TROCA_IMEDIATA'},
        'RECEBIDO_CLIENTE',
        ${notes || ''}
      )
      RETURNING *
    `;

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error('Erro ao registrar garantia:', error);
    return NextResponse.json({ error: 'Erro ao registrar garantia.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { id, ids, action, supplier_tracking, return_tracking } = await request.json();

    // Envio em lote de várias peças para o mesmo fornecedor
    if (action === 'SEND_SUPPLIER_BATCH' && Array.isArray(ids) && ids.length > 0) {
      for (const itemId of ids) {
        await sql`
          UPDATE warranty_returns
          SET status = 'ENVIADO_FORNECEDOR',
              supplier_tracking = ${supplier_tracking || 'Sem código informado'},
              sent_to_supplier_at = CURRENT_TIMESTAMP
          WHERE id = ${Number(itemId)}
        `;
      }
      return NextResponse.json({ message: 'Lote enviado ao fornecedor!' });
    }

    const [warranty] = await sql`SELECT * FROM warranty_returns WHERE id = ${Number(id)}`;
    if (!warranty) {
      return NextResponse.json({ error: 'Chamado de garantia não encontrado.' }, { status: 404 });
    }

    // Atualizar / corrigir códigos de rastreio (Ida e Volta) a qualquer momento
    if (action === 'UPDATE_TRACKING') {
      await sql`
        UPDATE warranty_returns
        SET supplier_tracking = ${supplier_tracking ?? warranty.supplier_tracking},
            return_tracking = ${return_tracking ?? warranty.return_tracking}
        WHERE id = ${Number(id)}
      `;
      return NextResponse.json({ message: 'Rastreios atualizados!' });
    }

    // Etapa 2: Enviar remessa individual ao fornecedor
    if (action === 'SEND_SUPPLIER') {
      await sql`
        UPDATE warranty_returns
        SET status = 'ENVIADO_FORNECEDOR',
            supplier_tracking = ${supplier_tracking || 'Sem código informado'},
            sent_to_supplier_at = CURRENT_TIMESTAMP
        WHERE id = ${Number(id)}
      `;
      return NextResponse.json({ message: 'Marcado como enviado ao fornecedor!' });
    }

    // Etapa 3: Fornecedor despachou o reenvio
    if (action === 'RETURN_SHIPPED') {
      await sql`
        UPDATE warranty_returns
        SET status = 'REENVIO_FORNECEDOR',
            return_tracking = ${return_tracking || 'Sem código informado'}
        WHERE id = ${Number(id)}
      `;
      return NextResponse.json({ message: 'Reenvio do fornecedor registrado!' });
    }

    // Etapa 4A: Reposição chegou -> soma de volta ao estoque de venda
    if (action === 'RESOLVE_STOCK') {
      if (warranty.variation_id) {
        await sql`
          UPDATE product_variations
          SET stock_quantity = stock_quantity + ${Number(warranty.quantity)}
          WHERE id = ${warranty.variation_id}
        `;
      }
      await sql`
        UPDATE warranty_returns
        SET status = 'RESOLVIDO_ESTOQUE',
            resolved_at = CURRENT_TIMESTAMP
        WHERE id = ${Number(id)}
      `;
      return NextResponse.json({ message: 'Peça reposta somada ao estoque!' });
    }

    // Etapa 4B: Fornecedor abateu em crédito
    if (action === 'RESOLVE_CREDIT') {
      await sql`
        UPDATE warranty_returns
        SET status = 'RESOLVIDO_CREDITO',
            resolved_at = CURRENT_TIMESTAMP
        WHERE id = ${Number(id)}
      `;
      return NextResponse.json({ message: 'Garantia encerrada com crédito!' });
    }

    return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 });
  } catch (error) {
    console.error('Erro ao atualizar garantia:', error);
    return NextResponse.json({ error: 'Erro ao atualizar garantia.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'ID não informado.' }, { status: 400 });

    await sql`DELETE FROM warranty_returns WHERE id = ${Number(id)}`;
    return NextResponse.json({ message: 'Registro de garantia excluído.' });
  } catch (error) {
    console.error('Erro ao excluir garantia:', error);
    return NextResponse.json({ error: 'Erro ao excluir garantia.' }, { status: 500 });
  }
}