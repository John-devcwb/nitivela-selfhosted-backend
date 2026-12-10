import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseNubankCsv,
  parseNubankOfx,
  parseNubankPdfLines,
  parseSantanderPdfPages,
  parseOpenInvoiceText,
} from '../src/modules/transactions/bank-import.js';

// Anonymized fixtures: structure/layout only, invented descriptions/values.

test('REC-011 Nubank CSV: purchase positive, payment negative and marked', () => {
  const csv = 'date,title,amount\n2026-11-01,Loja Ficticia - Parcela 1/3,"100,00"\n2026-11-05,Pagamento recebido,"-250,00"\n2026-11-06,Estorno Loja,"-10,00"\n';
  const { rows, errors } = parseNubankCsv(csv);
  assert.deepEqual(errors, []);
  assert.deepEqual(rows.map((r) => [r.type, r.amount, r.kind]), [
    ['EXPENSE', 100, 'transaction'],
    ['INCOME', 250, 'payment'],
    ['INCOME', 10, 'transaction'],
  ]);
});

test('REC-011 Nubank OFX: DEBIT expense, CREDIT payment marked, ledger total', () => {
  const ofx = `OFXHEADER:100
<OFX><CREDITCARDMSGSRSV1><CCSTMTTRNRS><CCSTMTRS>
<BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261101<TRNAMT>-100.00<FITID>abc<MEMO>Loja Ficticia</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261105<TRNAMT>250.00<FITID>def<MEMO>Pagamento recebido</STMTTRN>
</BANKTRANLIST>
<LEDGERBAL><BALAMT>-100.00<DTASOF>20261108</LEDGERBAL>
</CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1></OFX>`;
  const { rows, errors, expectedNetCents } = parseNubankOfx(ofx);
  assert.deepEqual(errors, []);
  assert.deepEqual(rows.map((r) => [r.date, r.type, r.amount, r.kind]), [
    ['2026-11-01', 'EXPENSE', 100, 'transaction'],
    ['2026-11-05', 'INCOME', 250, 'payment'],
  ]);
  assert.equal(expectedNetCents, 10000);
});

test('REC-011 OFX rejects entities/XXE payloads', () => {
  const evil = '<!DOCTYPE OFX [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><OFX>&xxe;</OFX>';
  const { rows, errors } = parseNubankOfx(evil);
  assert.equal(rows.length, 0);
  assert.ok(errors.length > 0);
});

test('REC-011 Nubank PDF lines: purchases, fees, credits, payment, reconciliation', () => {
  const lines = [
    'FATURA 08 DEZ 2026 EMISSÃO E ENVIO 01 DEZ 2026',
    'RESUMO DA FATURA ATUAL',
    'Fatura anterior R$ 250,00',
    'Pagamento recebido −R$ 250,00',
    'Total de compras de todos os cartões, 01 NOV a 01 DEZ R$ 100,00',
    'Outros lançamentos R$ 5,00',
    'Total a pagar R$ 105,00',
    'TRANSAÇÕES DE 01 NOV A 01 DEZ',
    '01 NOV •••• 1234 Loja Ficticia - Parcela 1/3 R$ 100,00',
    '05 NOV Pagamento em 05 NOV −R$ 250,00',
    '06 NOV Juros ficticios R$ 7,00',
    '06 NOV Credito ficticio −R$ 2,00',
  ];
  const { rows, errors, expectedNetCents } = parseNubankPdfLines(lines);
  assert.deepEqual(errors, []);
  assert.deepEqual(rows.map((r) => [r.date, r.type, r.amount, r.kind]), [
    ['2026-11-01', 'EXPENSE', 100, 'transaction'],
    ['2026-11-05', 'INCOME', 250, 'payment'],
    ['2026-11-06', 'EXPENSE', 7, 'transaction'],
    ['2026-11-06', 'INCOME', 2, 'transaction'],
  ]);
  assert.equal(expectedNetCents, 10500);
});

test('REC-011 Santander PDF items: two columns, parcela, payment, IOF, reconciliation', () => {
  const item = (x: number, y: number, str: string) => ({ x, y, str });
  const pages = [[
    item(300, 748, 'R$ 105,00'), item(400, 748, '10/12/2026'),
    item(10, 700, 'Detalhamento da Fatura'),
    item(33, 680, '01/11 Loja Ficticia'), item(168, 680, '01/03'), item(211, 680, '100,00'),
    item(327, 680, '02/11 Outra Loja'), item(462, 680, '01/01'), item(505, 680, '10,00'),
    item(33, 660, '05/11 PAGAMENTO DE FATURA-INTERNET'), item(201, 660, '-250,00'),
    item(327, 660, 'IOF DESPESA NO EXTERIOR'), item(506, 660, '5,00'),
    item(33, 640, '06/11 Estorno Loja'), item(205, 640, '-10,00'),
    item(10, 600, 'Resumo da Fatura'),
    item(10, 580, 'Saldo Anterior'), item(203, 580, '250,00'),
    item(10, 560, '(+) Compras/Despesas no periodo'), item(203, 560, '110,00'),
    item(10, 540, '(+) Despesas de credito/tarifas'), item(203, 540, '5,00'),
    item(10, 520, '(-) Total de pagamentos'), item(203, 520, '250,00'),
    item(10, 500, '(-) Total de creditos'), item(203, 500, '10,00'),
    item(10, 480, '(=) Total desta fatura'), item(203, 480, '105,00'),
  ]];
  const { rows, errors, expectedNetCents } = parseSantanderPdfPages(pages);
  assert.deepEqual(errors, []);
  assert.deepEqual(rows.map((r) => [r.date, r.type, r.amount, r.kind]), [
    ['2026-11-01', 'EXPENSE', 100, 'transaction'],
    ['2026-11-02', 'EXPENSE', 10, 'transaction'],
    ['2026-11-05', 'INCOME', 250, 'payment'],
    ['2026-11-02', 'EXPENSE', 5, 'transaction'],
    ['2026-11-06', 'INCOME', 10, 'transaction'],
  ]);
  assert.equal(expectedNetCents, 10500);
});

// Integration (CI PostgreSQL): ambiguous duplicate is marked and skipped by
// default, imported only when the user explicitly includes the line;
// reconciliation divergence blocks confirmation.
const hasDbBank = Boolean(process.env.DATABASE_URL);
test('REC-011 ambiguous duplicate default skip + reconciliation block', { skip: !hasDbBank }, async () => {
  const { prisma } = await import('../src/shared/db/prisma.js');
  const { previewImport, confirmImport } =
    await import('../src/modules/transactions/import.service.js');
  const household = await prisma.household.create({ data: { name: 'REC-011 bank test' } });
  try {
    const account = await prisma.account.create({
      data: {
        householdId: household.id, name: 'Cartao', type: 'CREDIT',
        balance: 0, totalBalance: 0, availableBalance: 0, allocatedBalance: 0,
      },
    });
    // Manually entered lookalike: same date/amount/type, different description.
    await prisma.transaction.create({
      data: {
        householdId: household.id, accountId: account.id, type: 'EXPENSE',
        categoryName: 'GROCERIES', amount: 100, description: 'Mercado manual',
        date: new Date('2026-11-01T00:00:00.000Z'),
      },
    });
    const csv = 'date,title,amount\n2026-11-01,Loja Ficticia,"100,00"\n2026-11-05,Pagamento recebido,"-100,00"\n';
    const input = { householdId: household.id, accountId: account.id, format: 'nubank-csv' as const, content: csv };
    const preview = await previewImport(input);
    assert.equal(preview.rows[0].ambiguousDuplicate, true);
    assert.equal(preview.summary.payments, 1);

    const skipped = await confirmImport(input);
    assert.equal(skipped.created, 0);
    assert.equal(skipped.skippedAmbiguous, 1);
    assert.equal(skipped.skippedPayments, 1);

    const included = await confirmImport({ ...input, includeLines: [preview.rows[0].line] });
    assert.equal(included.created, 1);
    // Reimport is idempotent (exact fingerprint duplicate).
    const again = await confirmImport({ ...input, includeLines: [preview.rows[0].line] });
    assert.equal(again.created, 0);

    // OFX whose ledger total diverges from the rows blocks confirmation.
    const badOfx = '<OFX><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261102<TRNAMT>-50.00<MEMO>Loja</STMTTRN>'
      + '<LEDGERBAL><BALAMT>-999.00</LEDGERBAL></OFX>';
    await assert.rejects(
      () => confirmImport({ householdId: household.id, accountId: account.id, format: 'nubank-ofx', content: badOfx }),
      /reconcile/i,
    );
  } finally {
    await prisma.household.delete({ where: { id: household.id } });
    await prisma.$disconnect();
  }
});

test('REC-011 Santander PDF: linha com valor zero nao bloqueia nem vira lancamento', () => {
  const item = (x: number, y: number, str: string) => ({ x, y, str });
  const pages = [[
    item(400, 748, '10/12/2026'),
    item(10, 700, 'Detalhamento da Fatura'),
    item(33, 680, '01/11 Loja Ficticia'), item(211, 680, '100,00'),
    item(33, 660, '02/11 Tarifa isenta ficticia'), item(211, 660, '0,00'),
    item(33, 640, '03/11 Credito zerado ficticio'), item(211, 640, '-0,00'),
    item(10, 600, 'Resumo da Fatura'),
    item(10, 580, 'Saldo Anterior'), item(203, 580, '0,00'),
    item(10, 480, '(=) Total desta fatura'), item(203, 480, '100,00'),
  ]];
  const { rows, errors, expectedNetCents } = parseSantanderPdfPages(pages);
  assert.deepEqual(errors, []);
  assert.deepEqual(rows.map((r) => [r.date, r.type, r.amount]), [
    ['2026-11-01', 'EXPENSE', 100],
  ]);
  assert.equal(expectedNetCents, 10000);
});

test('Santander PDF: parcela fica na descricao e resumo da fatura vai aberto', () => {
  const item = (x: number, y: number, str: string) => ({ x, y, str });
  const pages = [[
    item(400, 748, '10/12/2026'),
    item(10, 700, 'Detalhamento da Fatura'),
    item(33, 680, '01/03 Loja Ficticia'), item(168, 680, '04/10'), item(211, 680, '100,00'),
    item(33, 660, '02/11 Compra Unica'), item(168, 660, '01/01'), item(211, 660, '50,00'),
    item(33, 640, '05/11 PAGAMENTO DE FATURA-INTERNET'), item(201, 640, '-250,00'),
    item(33, 620, '06/11 Estorno Loja'), item(205, 620, '-10,00'),
    item(10, 600, 'Resumo da Fatura'),
    item(10, 580, 'Saldo Anterior'), item(203, 580, '250,00'),
    item(10, 520, '(-) Total de pagamentos'), item(203, 520, '250,00'),
    item(10, 480, '(=) Total desta fatura'), item(203, 480, '140,00'),
  ]];
  const result = parseSantanderPdfPages(pages);
  assert.deepEqual(result.errors, []);
  assert.equal(result.rows[0].description, 'Loja Ficticia (parcela 04/10)');
  assert.equal(result.rows[1].description, 'Compra Unica');
  assert.deepEqual(result.invoice, {
    totalCents: 14000,
    previousBalanceCents: 25000,
    previousPaymentCents: 25000,
  });
  assert.equal(result.expectedNetCents, 14000);
});

test('fatura aberta colada: formatos comuns, credito sinalizado e sem total', () => {
  const text = [
    'Fatura aberta',
    '10/12/2026 Mercado Exemplo R$ 1.234,56',
    '11/12 Farmacia Exemplo 45,90',
    '12 DEZ 2026 Loja Exemplo (parcela 04/10) R$ 100,00',
    '2026-12-13;Assinatura Exemplo;29.90',
    '14/12/2026 Estorno Exemplo -R$ 20,00',
    '15/12/2026 Pagamento de fatura -R$ 500,00',
    '16/12/2026 Tarifa isenta R$ 0,00',
  ].join('\n');
  const { rows, errors, expectedNetCents } = parseOpenInvoiceText(text, new Date('2026-12-20T12:00:00Z'));
  assert.deepEqual(errors, []);
  assert.equal(expectedNetCents, null);
  assert.deepEqual(rows.map((r) => [r.date, r.description, r.type, r.amount, r.kind]), [
    ['2026-12-10', 'Mercado Exemplo', 'EXPENSE', 1234.56, 'transaction'],
    ['2026-12-11', 'Farmacia Exemplo', 'EXPENSE', 45.9, 'transaction'],
    ['2026-12-12', 'Loja Exemplo (parcela 04/10)', 'EXPENSE', 100, 'transaction'],
    ['2026-12-13', 'Assinatura Exemplo', 'EXPENSE', 29.9, 'transaction'],
    ['2026-12-14', 'Estorno Exemplo', 'INCOME', 20, 'transaction'],
    ['2026-12-15', 'Pagamento de fatura', 'INCOME', 500, 'payment'],
  ]);
});

test('fatura aberta colada: ano inferido na virada e linha ilegivel vira erro', () => {
  const { rows, errors } = parseOpenInvoiceText(
    '28/12 Compra Exemplo 10,00\nlinha sem data nem valor\n32/01/2027 Compra Exemplo 10,00',
    new Date('2027-01-05T12:00:00Z'),
  );
  assert.deepEqual(rows.map((r) => r.date), ['2026-12-28']);
  assert.deepEqual(errors.map((e) => e.line), [2, 3]);
});

test('fatura aberta colada: limites de tamanho e linhas', () => {
  const many = Array.from({ length: 1001 }, () => '10/12/2026 Loja Exemplo 10,00').join('\n');
  assert.ok(parseOpenInvoiceText(many).errors.length > 0);
  assert.ok(parseOpenInvoiceText('x'.repeat(200_001)).errors.length > 0);
  assert.ok(parseOpenInvoiceText('   ').errors.length > 0);
});

// Integration (CI PostgreSQL): colar a fatura aberta de novo nao duplica, e
// a fatura fechada depois reconhece o que ja entrou pela colagem.
test('fatura aberta: colagem repetida e fatura fechada nao duplicam', { skip: !hasDbBank }, async () => {
  const { prisma } = await import('../src/shared/db/prisma.js');
  const { previewImport, confirmImport } =
    await import('../src/modules/transactions/import.service.js');
  const household = await prisma.household.create({ data: { name: 'Fatura aberta test' } });
  try {
    const account = await prisma.account.create({
      data: {
        householdId: household.id, name: 'Cartao', type: 'CREDIT',
        balance: 0, totalBalance: 0, availableBalance: 0, allocatedBalance: 0,
      },
    });
    const pasted = '10/12/2026 LOJA EXEMPLO 04/10 R$ 100,00\n11/12/2026 Mercado Exemplo R$ 50,00';
    const open = { householdId: household.id, accountId: account.id, format: 'open-invoice' as const, content: pasted };
    assert.equal((await confirmImport(open)).created, 2);
    assert.equal((await confirmImport(open)).created, 0);

    const closedCsv = 'date,title,amount\n2026-12-10,Loja Exemplo (parcela 04/10),"100,00"\n2026-12-11,Mercado Exemplo compra online,"50,00"\n';
    const preview = await previewImport({
      householdId: household.id, accountId: account.id, format: 'nubank-csv', content: closedCsv,
    });
    assert.equal(preview.rows[0].duplicate, true);
    assert.equal(preview.rows[1].ambiguousDuplicate, true);
    assert.equal(preview.summary.new, 0);
  } finally {
    await prisma.household.delete({ where: { id: household.id } });
    await prisma.$disconnect();
  }
});
