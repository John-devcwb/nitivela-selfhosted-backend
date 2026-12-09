#!/usr/bin/env node
/* global console, process, fetch, URL */
// Seed 100% fictício do ambiente de teste/homologação (REC-023).
// Cria o usuário de teste e dados de exemplo VIA API (invariantes preservadas).
// Idempotente: se as contas de teste já existirem, não duplica nada.
// Uso: node scripts/seed-test.mjs   (API_URL padrão http://localhost:3000)
const API = process.env.API_URL || 'http://localhost:3000';
const EMAIL = process.env.TEST_EMAIL || 'homologacao@nitivela.test';
const PASSWORD = process.env.TEST_PASSWORD || 'Nitivela-Teste-2026!';

const host = new URL(API).hostname;
if (!['localhost', '127.0.0.1', 'backend'].includes(host) && process.env.ALLOW_REMOTE_SEED !== '1') {
  console.error(`Recusado: seed de teste só roda contra localhost (API_URL=${API}).`);
  process.exit(1);
}

async function call(method, path, body, token) {
  const res = await fetch(API + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function must(method, path, body, token) {
  const { status, data } = await call(method, path, body, token);
  if (status >= 400 || data.success === false) {
    throw new Error(`${method} ${path} -> ${status}: ${JSON.stringify(data).slice(0, 300)}`);
  }
  return data.data;
}

const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
// Data no mês corrente, nunca no futuro.
const thisMonth = (day) => {
  const d = Math.min(day, now.getDate());
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(d)}`;
};
const monthStart = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
const inMonths = (n) => {
  const d = new Date(now.getFullYear(), now.getMonth() + n, 15);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-15`;
};

async function main() {
  let login = await call('POST', '/auth/login', { email: EMAIL, password: PASSWORD });
  if (login.status === 401) {
    login = await call('POST', '/auth/register', { email: EMAIL, password: PASSWORD });
  }
  if (!login.data?.data?.token) throw new Error(`Login/registro de teste falhou: ${login.status}`);
  const token = login.data.data.token;

  const accounts = await must('GET', '/accounts', undefined, token);
  const list = Array.isArray(accounts) ? accounts : accounts.accounts ?? [];
  if (list.some((a) => a.name === 'Conta corrente (teste)')) {
    console.log('Seed já aplicado — nada duplicado. Login:', EMAIL);
    return;
  }

  const checking = await must('POST', '/accounts', { name: 'Conta corrente (teste)', type: 'CHECKING', balance: 5000 }, token);
  const savings = await must('POST', '/accounts', { name: 'Poupança (teste)', type: 'SAVINGS', balance: 2000 }, token);
  const card = await must('POST', '/accounts', {
    name: 'Cartão (teste)', type: 'CREDIT', balance: 0,
    creditLimit: 6000, dueDay: 10, closingDay: 3, linkedAccountId: checking.id,
  }, token);

  const category = await must('POST', '/categories', { name: 'Homologação', type: 'EXPENSE' }, token);

  const tx = (body) => must('POST', '/transactions', body, token);
  await tx({ type: 'INCOME', accountId: checking.id, categoryName: 'SALARY', amount: 9000, description: 'Salário fictício', date: thisMonth(5) });
  await tx({ type: 'EXPENSE', accountId: checking.id, categoryName: 'GROCERIES', amount: 650, description: 'Mercado fictício', date: thisMonth(6) });
  await tx({ type: 'EXPENSE', accountId: checking.id, categoryName: 'RESTAURANT', amount: 180, description: 'Restaurante fictício', date: thisMonth(7) });
  await tx({ type: 'EXPENSE', accountId: checking.id, categoryName: 'TRANSPORTATION', amount: 220, description: 'Transporte fictício', date: thisMonth(8) });
  await tx({ type: 'EXPENSE', accountId: checking.id, categoryName: `CUSTOM:${category.id}`, amount: 75, description: 'Gasto de homologação', date: thisMonth(9) });
  // Compra no cartão: despesa por competência no mês da compra, saldo só no pagamento.
  await tx({ type: 'EXPENSE', accountId: card.id, categoryName: 'ONLINE_SHOPPING', amount: 450, description: 'Compra fictícia no cartão', date: thisMonth(9) });
  await tx({ type: 'EXPENSE', accountId: card.id, categoryName: 'SUBSCRIPTIONS', amount: 49.9, description: 'Assinatura fictícia', date: thisMonth(10) });

  await must('POST', '/accounts/transfer', { fromAccountId: checking.id, toAccountId: savings.id, amount: 500, description: 'Transferência fictícia' }, token);

  await must('POST', '/budgets', { categoryName: 'GROCERIES', monthlyLimit: 800, month: monthStart, type: 'EXPENSE' }, token);
  await must('POST', '/budgets', { categoryName: 'RESTAURANT', monthlyLimit: 200, month: monthStart, type: 'EXPENSE' }, token);

  await must('POST', '/savings-goals', {
    name: 'Viagem fictícia', targetAmount: 6000, currentAmount: 1500,
    targetDate: inMonths(6), accountId: savings.id,
  }, token);

  await must('POST', '/debts', { kind: 'RECEIVABLE', counterparty: 'Pessoa Fictícia', description: 'Empréstimo fictício a receber', amount: 300, dueDate: inMonths(1) }, token);
  await must('POST', '/debts', { kind: 'PAYABLE', counterparty: 'Fornecedor Fictício', description: 'Conta fictícia a pagar', amount: 180, dueDate: inMonths(1) }, token);

  console.log('Seed de teste aplicado (dados 100% fictícios).');
  console.log(`Login: ${EMAIL} / ${PASSWORD}`);
}

main().catch((error) => {
  console.error('Seed falhou:', error.message);
  process.exit(1);
});
