import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseImportCsv, importFingerprint, importCandidateKey } from '../src/modules/transactions/csv-import.js';

test('parses Brazilian CSV (; delimiter, dd/mm/yyyy, 1.234,56, sign = type)', () => {
  const { rows, errors } = parseImportCsv(
    'data;descricao;valor\n09/12/2026;Mercado;-1.234,56\n10/12/2026;Salario;5.000,00\n',
  );
  assert.deepEqual(errors, []);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], {
    line: 2, date: '2026-12-09', description: 'Mercado', type: 'EXPENSE', amount: 1234.56,
  });
  assert.equal(rows[1].type, 'INCOME');
  assert.equal(rows[1].amount, 5000);
});

test('parses comma CSV with quoted fields and ISO dates', () => {
  const { rows, errors } = parseImportCsv(
    'date,description,amount\n2026-12-09,"Padaria, centro",-25.90\n',
  );
  assert.deepEqual(errors, []);
  assert.equal(rows[0].description, 'Padaria, centro');
  assert.equal(rows[0].amount, 25.9);
});

test('invalid rows are reported by line and never silently dropped', () => {
  const { rows, errors } = parseImportCsv(
    'data;descricao;valor\n32/13/2026;X;-10,00\n09/12/2026;Y;abc\n09/12/2026;Z;0,00\n',
  );
  assert.equal(rows.length, 0);
  assert.deepEqual(errors.map((e) => e.line), [2, 3, 4]);
});

test('fingerprint is stable and distinguishes amount/date/description', () => {
  const row = { date: '2026-12-09', description: 'Mercado', type: 'EXPENSE' as const, amount: 10 };
  const a = importFingerprint('h1', 'acc1', row);
  assert.equal(a, importFingerprint('h1', 'acc1', { ...row, description: ' mercado ' }));
  assert.notEqual(a, importFingerprint('h1', 'acc1', { ...row, amount: 11 }));
  assert.notEqual(a, importFingerprint('h1', 'acc2', row));
  assert.match(a, /^[0-9a-f]{64}$/);
});

// Integration against the disposable PostgreSQL in CI: reimport creates nothing.
const hasDb = Boolean(process.env.DATABASE_URL);
test('confirm import is idempotent on reimport (REC-012)', { skip: !hasDb }, async () => {
  const { prisma } = await import('../src/shared/db/prisma.js');
  const { previewCsvImport, confirmCsvImport } =
    await import('../src/modules/transactions/import.service.js');
  const household = await prisma.household.create({ data: { name: 'REC-011 test' } });
  try {
    const account = await prisma.account.create({
      data: {
        householdId: household.id, name: 'Conta', type: 'CHECKING',
        balance: 0, totalBalance: 0, availableBalance: 0, allocatedBalance: 0,
      },
    });
    const csv = 'data;descricao;valor\n09/12/2026;Mercado;-100,00\n10/12/2026;Salario;1.000,00\n';
    const input = { householdId: household.id, accountId: account.id, csv };

    const preview = await previewCsvImport(input);
    assert.deepEqual(preview.summary, { total: 2, new: 2, duplicates: 0, ambiguous: 0, payments: 0, invalid: 0, suggested: 0 });

    assert.deepEqual(await confirmCsvImport(input), { created: 2, skippedDuplicates: 0, skippedAmbiguous: 0, skippedPayments: 0 });
    assert.deepEqual(await confirmCsvImport(input), { created: 0, skippedDuplicates: 2, skippedAmbiguous: 0, skippedPayments: 0 });

    const after = await prisma.account.findUniqueOrThrow({ where: { id: account.id } });
    assert.equal(after.availableBalance.toNumber(), 900);
    assert.equal(await prisma.transaction.count({ where: { householdId: household.id } }), 2);
  } finally {
    await prisma.household.delete({ where: { id: household.id } });
    await prisma.$disconnect();
  }
});

test('dedup fatura aberta x fechada: descricao normalizada casa, diferente cai ambiguo', () => {
  const open = { date: '2026-12-10', description: 'LOJA EXEMPLO 04/10', type: 'EXPENSE' as const, amount: 100 };
  const closed = { ...open, description: 'Loja Exemplo (parcela 04/10)' };
  assert.equal(importFingerprint('h1', 'acc1', open), importFingerprint('h1', 'acc1', closed));
  const other = { ...open, description: 'Loja Exemplo compra online' };
  assert.notEqual(importFingerprint('h1', 'acc1', open), importFingerprint('h1', 'acc1', other));
  // Mesma data, tipo e valor: e o criterio de possivel duplicada da previa.
  assert.equal(
    importCandidateKey(open.date, open.type, open.amount),
    importCandidateKey(other.date, other.type, other.amount),
  );
});
