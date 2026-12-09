import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggestCategory } from '../src/modules/categories/categorization.js';

const history = [
  { description: 'MERCADO XYZ 123', categoryName: 'GROCERIES', type: 'EXPENSE' as const },
  { description: 'Mercado XYZ', categoryName: 'GROCERIES', type: 'EXPENSE' as const },
  { description: 'Padaria Central', categoryName: 'FOOD', type: 'EXPENSE' as const },
  { description: 'Salario Empresa', categoryName: 'SALARY', type: 'INCOME' as const },
  { description: 'Loja Generica', categoryName: 'OTHER_EXPENSES', type: 'EXPENSE' as const },
];

test('REC-014 exact normalized description learns from household history', () => {
  assert.deepEqual(suggestCategory(history, 'mercado xyz', 'EXPENSE'), {
    categoryName: 'GROCERIES', basis: 'exact', support: 2,
  });
});

test('REC-014 token overlap suggests only with clear majority', () => {
  assert.equal(suggestCategory(history, 'Mercado XYZ filial sul', 'EXPENSE')?.categoryName, 'GROCERIES');
  const tied = [
    { description: 'Loja Central', categoryName: 'FOOD', type: 'EXPENSE' as const },
    { description: 'Loja Central', categoryName: 'CLOTHING', type: 'EXPENSE' as const },
  ];
  assert.equal(suggestCategory(tied, 'Loja Central', 'EXPENSE'), null);
});

test('REC-014 never learns generic categories or crosses type', () => {
  assert.equal(suggestCategory(history, 'Loja Generica', 'EXPENSE'), null);
  assert.equal(suggestCategory(history, 'Salario Empresa', 'EXPENSE'), null);
  assert.equal(suggestCategory(history, 'Desconhecido total', 'EXPENSE'), null);
});

// Integration against the disposable PostgreSQL in CI: import preview shows
// the supervised suggestion and confirm applies it instead of OTHER_*.
const hasDb = Boolean(process.env.DATABASE_URL);
test('REC-014 import preview suggests and confirm applies learned category', { skip: !hasDb }, async () => {
  const { prisma } = await import('../src/shared/db/prisma.js');
  const { previewCsvImport, confirmCsvImport } =
    await import('../src/modules/transactions/import.service.js');
  const household = await prisma.household.create({ data: { name: 'REC-014 test' } });
  try {
    const account = await prisma.account.create({
      data: {
        householdId: household.id, name: 'Conta', type: 'CHECKING',
        balance: 0, totalBalance: 0, availableBalance: 0, allocatedBalance: 0,
      },
    });
    await prisma.transaction.create({
      data: {
        householdId: household.id, accountId: account.id, type: 'EXPENSE',
        categoryName: 'GROCERIES', amount: 50, description: 'Mercado XYZ',
        date: new Date('2026-11-01T00:00:00.000Z'),
      },
    });
    const csv = 'data;descricao;valor\n09/12/2026;Mercado XYZ;-100,00\n10/12/2026;Novo Lugar;-20,00\n';
    const input = { householdId: household.id, accountId: account.id, csv };
    const preview = await previewCsvImport(input);
    assert.equal(preview.rows[0].suggestedCategoryName, 'GROCERIES');
    assert.equal(preview.rows[1].suggestedCategoryName, null);

    await confirmCsvImport(input);
    const imported = await prisma.transaction.findMany({
      where: { householdId: household.id, importFingerprint: { not: null } },
      orderBy: { date: 'asc' },
      select: { categoryName: true },
    });
    assert.deepEqual(imported.map((t) => t.categoryName), ['GROCERIES', 'OTHER_EXPENSES']);
  } finally {
    await prisma.household.delete({ where: { id: household.id } });
    await prisma.$disconnect();
  }
});
