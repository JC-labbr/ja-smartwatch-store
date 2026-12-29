import { sql } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    if (typeof body.is_active === 'boolean') {
      await sql`
        UPDATE products SET is_active = ${body.is_active}, updated_at = CURRENT_TIMESTAMP
        WHERE id = ${Number(id)}
      `;
    }

    if (body.variation_id && body.stock_quantity !== undefined) {
      await sql`
        UPDATE product_variations
        SET stock_quantity = ${Number(body.stock_quantity)}
        WHERE id = ${Number(body.variation_id)} AND product_id = ${Number(id)}
      `;
    }

    return NextResponse.json({ message: 'Atualizado com sucesso!' });
  } catch (error) {
    console.error('Erro ao atualizar produto:', error);
    return NextResponse.json({ error: 'Erro ao atualizar produto.' }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await sql`DELETE FROM products WHERE id = ${Number(id)}`;
    return NextResponse.json({ message: 'Produto excluído!' });
  } catch (error) {
    console.error('Erro ao excluir produto:', error);
    return NextResponse.json(
      { error: 'Não é possível excluir um produto que já possui pedidos vinculados. Desative-o da vitrine.' },
      { status: 400 }
    );
  }
}