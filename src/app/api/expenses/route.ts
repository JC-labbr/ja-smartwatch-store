import { sql } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const expenses = await sql`
      SELECT e.*, s.name AS supplier_name
      FROM expenses e
      LEFT JOIN suppliers s ON e.supplier_id = s.id
      ORDER BY
        CASE WHEN e.status = 'PENDENTE' THEN 0 ELSE 1 END,
        e.due_date ASC,
        e.id DESC
    `;
    return NextResponse.json(expenses);
  } catch (error) {
    console.error('Erro ao buscar contas a pagar:', error);
    return NextResponse.json({ error: 'Erro ao buscar contas a pagar.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { description, category, supplier_id, amount, due_date, status, notes } =
      await request.json();

    if (!description || !amount || !due_date) {
      return NextResponse.json(
        { error: 'Preencha descrição, valor e vencimento.' },
        { status: 400 }
      );
    }

    const isPaid = status === 'PAGO';
    const [created] = await sql`
      INSERT INTO expenses (
        description, category, supplier_id, amount, due_date, paid_date, status, notes
      ) VALUES (
        ${description},
        ${category || 'Despesa Geral'},
        ${supplier_id ? Number(supplier_id) : null},
        ${Number(amount)},
        ${due_date},
        ${isPaid ? due_date : null},
        ${isPaid ? 'PAGO' : 'PENDENTE'},
        ${notes || ''}
      )
      RETURNING *
    `;

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error('Erro ao cadastrar conta:', error);
    return NextResponse.json({ error: 'Erro ao cadastrar conta.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { id, status } = await request.json();
    const isPaid = status === 'PAGO';

    await sql`
      UPDATE expenses
      SET status = ${isPaid ? 'PAGO' : 'PENDENTE'},
          paid_date = ${isPaid ? new Date().toISOString().slice(0, 10) : null}
      WHERE id = ${Number(id)}
    `;

    return NextResponse.json({ message: 'Status da conta atualizado!' });
  } catch (error) {
    console.error('Erro ao atualizar conta:', error);
    return NextResponse.json({ error: 'Erro ao atualizar conta.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'ID não informado.' }, { status: 400 });

    await sql`DELETE FROM expenses WHERE id = ${Number(id)}`;
    return NextResponse.json({ message: 'Conta excluída.' });
  } catch (error) {
    console.error('Erro ao excluir conta:', error);
    return NextResponse.json({ error: 'Erro ao excluir conta.' }, { status: 500 });
  }
}