import type { FastifyInstance } from 'fastify';
import { authMiddleware, getAuthUser } from '../../shared/middleware/auth.middleware.js';
import { getUserByFirebaseUid } from '../../shared/middleware/authorization.middleware.js';
import { prisma } from '../../shared/db/prisma.js';
import { NotFoundError } from '../../shared/errors/index.js';
import {
  updateUserPreferences,
  getOrCreateReferralCode,
  deleteUser,
  resetUserData,
  exportUserData,
} from './users.service.js';
import { updateUserPreferencesSchema } from './users.schema.js';
import { getReferralCount } from './referrals.service.js';
import { toPublicUser, publicUserResponseSchema } from './public-user.js';

export async function userRoutes(app: FastifyInstance) {
  /**
   * GET /users/me
   * Get current user info and preferences
   */
  app.get(
    '/me',
    {
      schema: {
        description: 'Get current user info and preferences',
        tags: ['Users'],
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              data: publicUserResponseSchema,
            },
          },
        },
      },
      preHandler: authMiddleware(),
    },
    async (request, reply) => {
      const authUser = getAuthUser(request);
      const user = await getUserByFirebaseUid(authUser.uid, authUser.email);

      return reply.send({
        success: true,
        data: toPublicUser(user as unknown as Record<string, unknown>),
      });
    }
  );

  /**
   * PUT /users/me/preferences
   * Update user preferences
   */
  app.put(
    '/me/preferences',
    {
      schema: {
        description: 'Update user preferences',
        tags: ['Users'],
        security: [{ bearerAuth: [] }],
        body: {
          type: 'object',
          properties: {
            currency: { type: 'string' },
            language: { type: 'string' },
            timezone: { type: 'string' },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              data: publicUserResponseSchema,
            },
          },
        },
      },
      preHandler: authMiddleware(),
    },
    async (request, reply) => {
      const authUser = getAuthUser(request);
      const user = await getUserByFirebaseUid(authUser.uid, authUser.email);
      const input = updateUserPreferencesSchema.parse(request.body);

      const updated = await updateUserPreferences(user.id, input);

      return reply.send({
        success: true,
        data: toPublicUser(updated as unknown as Record<string, unknown>),
      });
    }
  );

  /**
   * GET /users/me/referral-code
   * Get or create referral code and count for current user
   */
  app.get(
    '/me/referral-code',
    {
      schema: {
        description: 'Get or create referral code and count for current user',
        tags: ['Users'],
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              data: {
                type: 'object',
                properties: {
                  referralCode: { type: 'string' },
                  referralCount: { type: 'number' },
                },
              },
            },
          },
        },
      },
      preHandler: authMiddleware(),
    },
    async (request, reply) => {
      const authUser = getAuthUser(request);
      const user = await getUserByFirebaseUid(authUser.uid, authUser.email);
      const referralCode = await getOrCreateReferralCode(user.id);
      const referralCount = await getReferralCount(user.id);

      return reply.send({
        success: true,
        data: {
          referralCode,
          referralCount,
        },
      });
    }
  );


  // LGPD: export everything the user can access as one JSON download.
  app.get(
    '/me/export',
    {
      config: { rateLimit: { max: 5, timeWindow: '1 hour' } },
      schema: {
        description: 'Export the current user data as JSON',
        tags: ['Users'],
        security: [{ bearerAuth: [] }],
      },
      preHandler: authMiddleware(),
    },
    async (request, reply) => {
      const authUser = getAuthUser(request);
      const user = await prisma.user.findUnique({
        where: { firebaseUid: authUser.uid },
        select: { id: true },
      });
      if (!user) throw new NotFoundError('User');
      const data = await exportUserData(user.id);
      reply.header('content-disposition', 'attachment; filename="nitivela-meus-dados.json"');
      // Decimal values serialize as strings, never as lossy floats.
      return reply.type('application/json').send(JSON.stringify(
        { success: true, data },
        (_key, value) => (value && typeof value === 'object' && value.constructor?.name === 'Decimal' ? value.toString() : value),
      ));
    }
  );

  /**
   * POST /users/me/reset
   * Reset user account - delete all data but keep user (for starting fresh)
   */
  app.post(
    '/me/reset',
    {
      schema: {
        description: 'Reset user account - delete all data but keep user. This will delete all households where the user is the only member, along with all accounts, transactions, budgets, savings goals, and recurring transactions. For households with other members, only the user membership will be removed. The user will remain in the database and Firebase Auth, but onboarding will be reset.',
        tags: ['Users'],
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              message: { type: 'string' },
            },
          },
        },
      },
      config: { rateLimit: { max: 5, timeWindow: '1 hour' } },
      preHandler: authMiddleware(),
    },
    async (request, reply) => {
      const authUser = getAuthUser(request);
      // Use getUserByFirebaseUid from users.service (not from authorization middleware)
      const user = await prisma.user.findUnique({
        where: { firebaseUid: authUser.uid },
      });
      
      if (!user) {
        throw new NotFoundError('User');
      }
      
      await resetUserData(user.id);

      return reply.send({
        success: true,
        message: 'User account reset successfully',
      });
    }
  );

  /**
   * DELETE /users/me
   * Delete current user and all related data (cascade deletion)
   */
  app.delete(
    '/me',
    {
      schema: {
        description: 'Delete current user and all related data. This will delete all households where the user is the only member, along with all accounts, transactions, budgets, savings goals, and recurring transactions. For households with other members, only the user membership will be removed.',
        tags: ['Users'],
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              message: { type: 'string' },
            },
          },
          400: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              error: { type: 'string' },
            },
          },
        },
      },
      config: { rateLimit: { max: 5, timeWindow: '1 hour' } },
      preHandler: authMiddleware(),
    },
    async (request, reply) => {
      const authUser = getAuthUser(request);
      // Server-side confirmation: the client must echo the account email.
      const confirmEmail = (request.body as { confirmEmail?: string } | undefined)?.confirmEmail;
      if (!confirmEmail || confirmEmail.trim().toLowerCase() !== authUser.email.trim().toLowerCase()) {
        return reply.code(400).send({ success: false, error: 'Confirmation email does not match' });
      }
      // Use findUnique instead of upsert for deletion - we don't want to create user if it doesn't exist
      const user = await prisma.user.findUnique({
        where: { firebaseUid: authUser.uid },
      });
      
      if (!user) {
        throw new NotFoundError('User');
      }
      
      await deleteUser(user.id);

      return reply.send({
        success: true,
        message: 'User and all related data deleted successfully',
      });
    }
  );
}



