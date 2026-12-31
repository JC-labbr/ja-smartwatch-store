import { sql } from '@/lib/db';
import { NextResponse } from 'next/server';

async function ensureTable() {
  await sql`
    CREATE TABLE IF NOT EXISTS daily_reports (
      id SERIAL PRIMARY KEY,
      report_date DATE DEFAULT CURRENT_DATE,
      status VARCHAR(30) DEFAULT 'SUCESSO',
      db_latency_ms INT DEFAULT 0,
      daily_orders_count INT DEFAULT 0,
      daily_revenue NUMERIC(10, 2) DEFAULT 0,
      daily_profit NUMERIC(10, 2) DEFAULT 0,
      pending_orders_count INT DEFAULT 0,
      low_stock_count INT DEFAULT 0,
      overdue_expenses_count INT DEFAULT 0,
      open_warranties_count INT DEFAULT 0,
      report_text TEXT NOT NULL,
      delivery_channel VARCHAR(100) DEFAULT 'PAINEL_ADMIN',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `;
}

export async function GET(request: Request) {
  const startTime = Date.now();

  try {
    const authHeader = request.headers.get('authorization');
    const url = new URL(request.url);
    const isManualTest = url.searchParams.get('manual') === '1';
    const isListOnly = url.searchParams.get('list') === '1';

    await ensureTable();

    // Modo leitura: usado pelo /admin ao abrir a página para exibir os relatórios salvos
    if (isListOnly) {
      const recentLogs = await sql`
        SELECT * FROM daily_reports ORDER BY created_at DESC LIMIT 10
      `;
      return NextResponse.json({
        ok: true,
        report: recentLogs[0] || null,
        recentLogs,
      });
    }

    // 1. Segurança: valida token do Cron da Vercel (ou permite disparo manual do Admin)
    if (
      process.env.CRON_SECRET &&
      !isManualTest &&
      authHeader !== `Bearer ${process.env.CRON_SECRET}`
    ) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    // 2. Coleta completa de métricas em tempo real no Neon
    const [
      todayPaidOrders,
      pendingOrders,
      lowStockVars,
      dueExpenses,
      openWarranties,
      allPaidOrders,
      allEntries,
      allPaidExpenses,
    ] = await Promise.all([
      sql`
        SELECT COUNT(*)::int AS qty,
               COALESCE(SUM(total_amount), 0) AS revenue,
               COALESCE(SUM(total_amount - total_cost - COALESCE(payment_fee, 0)), 0) AS profit
        FROM orders
        WHERE status = 'PAGO'
          AND DATE(created_at AT TIME ZONE 'America/Sao_Paulo') = DATE(NOW() AT TIME ZONE 'America/Sao_Paulo')
      `,
      sql`
        SELECT COUNT(*)::int AS qty, COALESCE(SUM(total_amount), 0) AS total
        FROM orders
        WHERE status = 'AGUARDANDO_PAGAMENTO'
      `,
      sql`
        SELECT p.name AS product_name, pv.variation_name, pv.stock_quantity, pv.min_stock_alert
        FROM product_variations pv
        JOIN products p ON p.id = pv.product_id
        WHERE p.is_active = true AND pv.stock_quantity <= pv.min_stock_alert
        ORDER BY pv.stock_quantity ASC
      `,
      sql`
        SELECT description, amount, due_date
        FROM expenses
        WHERE status = 'PENDENTE'
          AND due_date <= (DATE(NOW() AT TIME ZONE 'America/Sao_Paulo') + INTERVAL '1 day')
        ORDER BY due_date ASC
      `,
      sql`
        SELECT rma_code, customer_name, status
        FROM warranty_returns
        WHERE status NOT LIKE 'RESOLVIDO%'
      `,
      sql`SELECT COALESCE(SUM(total_amount), 0) AS total, COALESCE(SUM(payment_fee), 0) AS fees FROM orders WHERE status = 'PAGO'`,
      sql`SELECT COALESCE(SUM(total_cost + COALESCE(shipping_cost, 0)), 0) AS total FROM stock_entries`,
      sql`SELECT COALESCE(SUM(amount), 0) AS total FROM expenses WHERE status = 'PAGO'`,
    ]);

    const dbLatencyMs = Date.now() - startTime;

    const todayQty = Number(todayPaidOrders[0]?.qty || 0);
    const todayRev = Number(todayPaidOrders[0]?.revenue || 0);
    const todayProfit = Number(todayPaidOrders[0]?.profit || 0);
    const pendQty = Number(pendingOrders[0]?.qty || 0);
    const pendTotal = Number(pendingOrders[0]?.total || 0);

    const overallBalance =
      Number(allPaidOrders[0]?.total || 0) -
      (Number(allEntries[0]?.total || 0) +
        Number(allPaidExpenses[0]?.total || 0) +
        Number(allPaidOrders[0]?.fees || 0));

    const brl = (v: number) =>
      v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    const todayStr = new Date().toLocaleDateString('pt-BR', {
      timeZone: 'America/Sao_Paulo',
    });

    // 3. Montagem do Boletim Diário Estruturado (com escapes Unicode para preservar ícones)
    const lines = [
      `\u{1F4CA} *RELATÓRIO DIÁRIO — J&A SMARTWATCH* (${todayStr})`,
      `\u{1F7E2} *Status do Sistema:* Online (Banco Neon: ${dbLatencyMs}ms)`,
      ``,
      `\u{1F4B0} *RESUMO DE VENDAS DO DIA*`,
      `• Vendas Confirmadas: ${todayQty} pedido(s)`,
      `• Faturamento Hoje: ${brl(todayRev)}`,
      `• Lucro Líquido Hoje: ${brl(todayProfit)}`,
      `• Aguardando Pagamento: ${pendQty} pedido(s) (${brl(pendTotal)})`,
      `• Saldo Geral de Caixa: ${brl(overallBalance)}`,
      ``,
      `\u{1F4E6} *MONITORAMENTO DE ESTOQUE (${lowStockVars.length} alertas)*`,
      ...(lowStockVars.length === 0
        ? [`• Todo o estoque está acima do mínimo.`]
        : lowStockVars.slice(0, 8).map(
            (i) => `• ${i.product_name} (${i.variation_name}): *${i.stock_quantity} un.* (Mín: ${i.min_stock_alert})`
          )),
      ``,
      `\u{1F9FE} *CONTAS A PAGAR (Vencidas ou Vencendo Amanhã: ${dueExpenses.length})*`,
      ...(dueExpenses.length === 0
        ? [`• Nenhuma conta crítica para hoje/amanhã.`]
        : dueExpenses.map(
            (e) =>
              `• ${e.description}: ${brl(Number(e.amount))} (Venc: ${new Date(e.due_date).toLocaleDateString('pt-BR', { timeZone: 'UTC' })})`
          )),
      ``,
      `\u{1F6E1}\u{FE0F} *GARANTIAS & REMESSAS RMA:* ${openWarranties.length} chamado(s) em andamento`,
    ];

    const reportText = lines.join('\n');
    const channels: string[] = ['PAINEL_ADMIN'];

    // 4A. Envio opcional por E-mail (Resend API)
    if (process.env.RESEND_API_KEY && process.env.REPORT_EMAIL_TO) {
      const emailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: 'J&A Smartwatch Monitor <onboarding@resend.dev>',
          to: [process.env.REPORT_EMAIL_TO],
          subject: `\u{1F4CA} Fechamento Diário J&A Smartwatch — ${todayStr} (${brl(todayRev)})`,
          text: reportText.replace(/\*/g, ''),
        }),
      });
      if (emailRes.ok) channels.push('EMAIL_RESEND');
    }

    // 4B. Envio opcional por Webhook WhatsApp
    if (process.env.WHATSAPP_WEBHOOK_URL) {
      const waRes = await fetch(process.env.WHATSAPP_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project: 'J&A Smartwatch',
          date: todayStr,
          message: reportText,
          metrics: { todayQty, todayRev, todayProfit, overallBalance },
        }),
      });
      if (waRes.ok) channels.push('WHATSAPP_WEBHOOK');
    }

    // 5. Grava o log de auditoria no banco Neon
    const [savedLog] = await sql`
      INSERT INTO daily_reports (
        status, db_latency_ms, daily_orders_count, daily_revenue, daily_profit,
        pending_orders_count, low_stock_count, overdue_expenses_count,
        open_warranties_count, report_text, delivery_channel
      ) VALUES (
        'SUCESSO',
        ${dbLatencyMs},
        ${todayQty},
        ${todayRev},
        ${todayProfit},
        ${pendQty},
        ${lowStockVars.length},
        ${dueExpenses.length},
        ${openWarranties.length},
        ${reportText},
        ${channels.join(' + ')}
      )
      RETURNING *
    `;

    return NextResponse.json({
      ok: true,
      report: savedLog,
      recentLogs: await sql`SELECT * FROM daily_reports ORDER BY created_at DESC LIMIT 10`,
    });
  } catch (error: unknown) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'digest' in error &&
      error.digest === 'NEXT_PRERENDER_INTERRUPTED'
    ) {
      throw error;
    }
    console.error('Erro no monitoramento diário:', error);
    return NextResponse.json(
      { error: 'Falha ao gerar relatório de monitoramento.' },
      { status: 500 }
    );
  }
}