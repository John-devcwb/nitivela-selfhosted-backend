import type { FastifyInstance } from 'fastify';
import { authMiddleware } from '../../shared/middleware/auth.middleware.js';
import {
  requireHouseholdMember,
  requireEditor,
  ensurePersonalHousehold,
} from '../../shared/middleware/authorization.middleware.js';
import {
  createDebtSchema,
  settleDebtSchema,
  linkSettlementCashSchema,
  settlementParamSchema,
  listDebtsQuerySchema,
  debtIdParamSchema,
  debtResponseSchema,
  debtListResponseSchema,
} from './debts.schema.js';
import * as debtsService from './debts.service.js';

/**
 * REC-015 debts/reimbursements: separate module, manual conciliation.
 * Reads need household membership; writes need EDITOR+. The household is
 * resolved from the query/body or defaults to the personal household, and
 * every service query is household-scoped (no IDOR).
 */
export async function debtRoutes(app: FastifyInstance) {
  app.addHook('preHandler', authMiddleware());

  app.post('/', {
    schema: {
      description: 'Create a debt/reimbursement (REC-015)',
      tags: ['Debts'],
      security: [{ bearerAuth: [] }],
      body: {
        type: 'object',
        required: ['kind', 'counterparty', 'amount'],
        properties: {
          householdId: { type: 'string', format: 'uuid' },
          kind: { type: 'string', enum: ['RECEIVABLE', 'PAYABLE'] },
          counterparty: { type: 'string', maxLength: 100 },
          description: { type: 'string', maxLength: 255 },
          amount: { type: 'number' },
          dueDate: { type: 'string' },
          notes: { type: 'string', maxLength: 1000 },
        },
      },
      response: debtResponseSchema,
    },
  }, async (request, reply) => {
    const body = createDebtSchema.parse(request.body);
    const householdId = body.householdId || (await ensurePersonalHousehold(request));
    await requireEditor(request, householdId);
    const debt = await debtsService.createDebt({ ...body, householdId });
    return reply.send({ success: true, data: debt });
  });

  app.get('/', {
    schema: {
      description: 'List debts/reimbursements (REC-015)',
      tags: ['Debts'],
      security: [{ bearerAuth: [] }],
      querystring: {
        type: 'object',
        properties: {
          householdId: { type: 'string', format: 'uuid' },
          kind: { type: 'string', enum: ['RECEIVABLE', 'PAYABLE'] },
          status: { type: 'string', enum: ['OPEN', 'PARTIALLY_SETTLED', 'SETTLED', 'CANCELLED'] },
        },
      },
      response: debtListResponseSchema,
    },
  }, async (request, reply) => {
    const query = listDebtsQuerySchema.parse(request.query);
    const householdId = query.householdId || (await ensurePersonalHousehold(request));
    await requireHouseholdMember(request, householdId);
    const debts = await debtsService.listDebts({ ...query, householdId });
    return reply.send({ success: true, data: debts });
  });

  app.get<{ Params: { debtId: string }; Querystring: { householdId?: string } }>('/:debtId', {
    schema: {
      description: 'Get a debt/reimbursement with settlements (REC-015)',
      tags: ['Debts'],
      security: [{ bearerAuth: [] }],
      params: { type: 'object', required: ['debtId'], properties: { debtId: { type: 'string', format: 'uuid' } } },
      querystring: { type: 'object', properties: { householdId: { type: 'string', format: 'uuid' } } },
      response: debtResponseSchema,
    },
  }, async (request, reply) => {
    const { debtId } = debtIdParamSchema.parse(request.params);
    const query = listDebtsQuerySchema.parse(request.query);
    const householdId = query.householdId || (await ensurePersonalHousehold(request));
    await requireHouseholdMember(request, householdId);
    const debt = await debtsService.getDebt(debtId, householdId);
    return reply.send({ success: true, data: debt });
  });

  app.post<{ Params: { debtId: string }; Querystring: { householdId?: string } }>('/:debtId/settlements', {
    schema: {
      description: 'Settle (partially or fully) a debt/reimbursement (REC-015)',
      tags: ['Debts'],
      security: [{ bearerAuth: [] }],
      params: { type: 'object', required: ['debtId'], properties: { debtId: { type: 'string', format: 'uuid' } } },
      querystring: { type: 'object', properties: { householdId: { type: 'string', format: 'uuid' } } },
      body: {
        type: 'object',
        required: ['amount'],
        properties: {
          amount: { type: 'number' },
          date: { type: 'string' },
          transactionId: { type: 'string', format: 'uuid' },
          accountId: { type: 'string', format: 'uuid' },
          notes: { type: 'string', maxLength: 1000 },
        },
      },
      response: debtResponseSchema,
    },
  }, async (request, reply) => {
    const { debtId } = debtIdParamSchema.parse(request.params);
    const query = listDebtsQuerySchema.parse(request.query);
    const body = settleDebtSchema.parse(request.body);
    const householdId = query.householdId || (await ensurePersonalHousehold(request));
    await requireEditor(request, householdId);
    const debt = await debtsService.settleDebt(debtId, householdId, body);
    return reply.send({ success: true, data: debt });
  });


  app.post<{ Params: { debtId: string; settlementId: string }; Querystring: { householdId?: string } }>(
    '/:debtId/settlements/:settlementId/cash', {
    schema: {
      description: 'Link cash account to a settlement recorded without one (REC-015)',
      tags: ['Debts'],
      security: [{ bearerAuth: [] }],
      params: {
        type: 'object', required: ['debtId', 'settlementId'],
        properties: {
          debtId: { type: 'string', format: 'uuid' },
          settlementId: { type: 'string', format: 'uuid' },
        },
      },
      querystring: { type: 'object', properties: { householdId: { type: 'string', format: 'uuid' } } },
      body: {
        type: 'object',
        required: ['accountId'],
        properties: { accountId: { type: 'string', format: 'uuid' } },
      },
      response: debtResponseSchema,
    },
  }, async (request, reply) => {
    const { debtId, settlementId } = settlementParamSchema.parse(request.params);
    const query = listDebtsQuerySchema.parse(request.query);
    const body = linkSettlementCashSchema.parse(request.body);
    const householdId = query.householdId || (await ensurePersonalHousehold(request));
    await requireEditor(request, householdId);
    const debt = await debtsService.linkSettlementCash(debtId, settlementId, householdId, body);
    return reply.send({ success: true, data: debt });
  });

  app.post<{ Params: { debtId: string }; Querystring: { householdId?: string } }>('/:debtId/cancel', {
    schema: {
      description: 'Cancel a debt/reimbursement (REC-015)',
      tags: ['Debts'],
      security: [{ bearerAuth: [] }],
      params: { type: 'object', required: ['debtId'], properties: { debtId: { type: 'string', format: 'uuid' } } },
      querystring: { type: 'object', properties: { householdId: { type: 'string', format: 'uuid' } } },
      response: debtResponseSchema,
    },
  }, async (request, reply) => {
    const { debtId } = debtIdParamSchema.parse(request.params);
    const query = listDebtsQuerySchema.parse(request.query);
    const householdId = query.householdId || (await ensurePersonalHousehold(request));
    await requireEditor(request, householdId);
    const debt = await debtsService.cancelDebt(debtId, householdId);
    return reply.send({ success: true, data: debt });
  });
}
