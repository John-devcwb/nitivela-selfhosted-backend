import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../shared/db/prisma.js';
import { BadRequestError, ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { remainingAmount, settlementBalanceChange, statusAfterSettlement } from './debts.js';
import { updateBalanceForNormalTransaction } from '../../shared/services/balance.service.js';
import type { CreateDebtInput, ListDebtsQuery, SettleDebtInput } from './debts.schema.js';

/**
 * REC-015 debts/reimbursements. Every query is household-scoped; a debt of
 * another household is indistinguishable from a missing one. Settling with
 * an account moves that balance through a TRANSFER cash movement, never an
 * income/expense transaction (D08). Without an account, only the
 * settlement is recorded.
 */
function present<T extends { amount: Prisma.Decimal; settledAmount: Prisma.Decimal }>(debt: T) {
  const amount = debt.amount.toNumber();
  const settledAmount = debt.settledAmount.toNumber();
  return { ...debt, amount, settledAmount, remainingAmount: remainingAmount(amount, settledAmount) };
}

export async function createDebt(input: CreateDebtInput & { householdId: string }) {
  const debt = await prisma.debt.create({
    data: {
      householdId: input.householdId,
      kind: input.kind,
      counterparty: input.counterparty,
      description: input.description,
      amount: new Prisma.Decimal(input.amount),
      dueDate: input.dueDate,
      notes: input.notes,
    },
  });
  return present(debt);
}

export async function listDebts(query: ListDebtsQuery & { householdId: string }) {
  const debts = await prisma.debt.findMany({
    where: {
      householdId: query.householdId,
      ...(query.kind && { kind: query.kind }),
      ...(query.status && { status: query.status }),
    },
    orderBy: [{ status: 'asc' }, { dueDate: 'asc' }, { createdAt: 'desc' }],
    take: 500,
    include: { settlements: { orderBy: { date: 'desc' } } },
  });
  return debts.map((debt) => ({
    ...present(debt),
    settlements: debt.settlements.map((st) => ({ ...st, amount: st.amount.toNumber() })),
  }));
}

export async function getDebt(debtId: string, householdId: string) {
  const debt = await prisma.debt.findFirst({
    where: { id: debtId, householdId },
    include: { settlements: { orderBy: { date: 'asc' } } },
  });
  if (!debt) throw new NotFoundError('Debt');
  return {
    ...present(debt),
    settlements: debt.settlements.map((s) => ({ ...s, amount: s.amount.toNumber() })),
  };
}

export async function settleDebt(debtId: string, householdId: string, input: SettleDebtInput) {
  const debt = await prisma.debt.findFirst({ where: { id: debtId, householdId } });
  if (!debt) throw new NotFoundError('Debt');
  if (debt.status === 'CANCELLED' || debt.status === 'SETTLED') {
    throw new ConflictError(`Debt is ${debt.status.toLowerCase()} and cannot be settled`);
  }
  const remaining = remainingAmount(debt.amount.toNumber(), debt.settledAmount.toNumber());
  if (input.amount > remaining) {
    throw new BadRequestError(`Settlement exceeds remaining amount (${remaining})`);
  }
  if (input.accountId && input.transactionId) {
    throw new BadRequestError('Choose an account or link a transaction, not both');
  }
  let account: { id: string; type: string } | null = null;
  if (input.accountId) {
    account = await prisma.account.findFirst({
      where: { id: input.accountId, householdId, isActive: true },
      select: { id: true, type: true },
    });
    if (!account) throw new NotFoundError('Account');
    if (account.type === 'CREDIT') {
      throw new BadRequestError('Choose a bank or cash account for the settlement');
    }
  }
  if (input.transactionId) {
    const tx = await prisma.transaction.findFirst({
      where: { id: input.transactionId, householdId },
      select: { id: true },
    });
    if (!tx) throw new NotFoundError('Transaction');
  }

  const newSettled = debt.settledAmount.plus(new Prisma.Decimal(input.amount));
  const status = statusAfterSettlement(debt.amount.toNumber(), newSettled.toNumber());

  // Atomic guard: only apply if settled_amount is still what we read, so two
  // concurrent settlements cannot over-settle the debt.
  const updated = await prisma.$transaction(async (tx) => {
    const guard = await tx.debt.updateMany({
      where: {
        id: debtId,
        householdId,
        settledAmount: debt.settledAmount,
        status: { in: ['OPEN', 'PARTIALLY_SETTLED'] },
      },
      data: { settledAmount: newSettled, status },
    });
    if (guard.count !== 1) throw new ConflictError('Debt changed concurrently; retry');
    let transactionId = input.transactionId;
    const balanceChange = settlementBalanceChange(debt.kind, input.amount, Boolean(account));
    if (account) {
      const cash = await tx.transaction.create({
        data: {
          householdId,
          type: 'TRANSFER',
          accountId: account.id,
          categoryName: 'TRANSFER',
          amount: new Prisma.Decimal(input.amount),
          description: debt.kind === 'RECEIVABLE'
            ? `Recebimento de ${debt.counterparty}`
            : `Pagamento para ${debt.counterparty}`,
          date: input.date ?? new Date(),
          notes: input.notes,
          paid: true,
          attachmentUrl: `debt_settle:${debt.kind}:${debtId}`,
        },
        select: { id: true },
      });
      transactionId = cash.id;
      await updateBalanceForNormalTransaction(tx, account.id, balanceChange);
    }
    await tx.debtSettlement.create({
      data: {
        debtId,
        amount: new Prisma.Decimal(input.amount),
        date: input.date ?? new Date(),
        transactionId,
        notes: input.notes,
      },
    });
    return tx.debt.findFirstOrThrow({ where: { id: debtId, householdId } });
  });
  return {
    ...present(updated),
    cashAccountId: account?.id ?? null,
    cashBalanceChange: settlementBalanceChange(debt.kind, input.amount, Boolean(account)),
  };
}

export async function cancelDebt(debtId: string, householdId: string) {
  const debt = await prisma.debt.findFirst({ where: { id: debtId, householdId } });
  if (!debt) throw new NotFoundError('Debt');
  if (debt.status === 'SETTLED') throw new ConflictError('Settled debt cannot be cancelled');
  const updated = await prisma.debt.update({
    where: { id: debtId },
    data: { status: 'CANCELLED' },
  });
  return present(updated);
}
