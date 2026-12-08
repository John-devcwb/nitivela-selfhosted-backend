import type { FastifyInstance } from 'fastify';
import { authMiddleware, getAuthUser } from '../../shared/middleware/auth.middleware.js';
import {
  getUserByFirebaseUid,
  getUserHouseholds,
} from '../../shared/middleware/authorization.middleware.js';
import { getOrCreatePersonalHousehold } from '../households/households.service.js';
import { processReferralCode } from '../users/referrals.service.js';
import { prisma } from '../../shared/db/prisma.js';

import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { env } from '../../shared/config/env.js';
import { hashPassword, verifyPassword } from '../../shared/auth/password.js';
import { issueLocalToken } from '../../shared/auth/token.js';

const credentials = z.object({
  email: z.string().trim().email().max(254).transform(value => value.toLowerCase()),
  password: z.string().min(12).max(1024).refine(value => Buffer.byteLength(value, 'utf8') <= 1024),
}).strict();

export async function authRoutes(app: FastifyInstance) {
  app.get('/mode', async () => ({ success: true, data: { mode: env.AUTH_MODE } }));

  if (env.AUTH_MODE === 'local') {
    const dummyHash = 'scrypt-v1
  /**
   * GET /auth/me
   * Get current user info
   * Returns user's households (if any)
   */
  app.get(
    '/me',
    {
      schema: {
        description: 'Get current authenticated user info',
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              data: {
                type: 'object',
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  email: { type: 'string', format: 'email' },
                  firebaseUid: { type: 'string' },
                  createdAt: { type: 'string', format: 'date-time' },
                  households: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string', format: 'uuid' },
                        name: { type: 'string' },
                        role: { type: 'string' },
                        joinedAt: { type: 'string', format: 'date-time' },
                        createdAt: { type: 'string', format: 'date-time' },
                        updatedAt: { type: 'string', format: 'date-time' },
                      },
                      // IMPORTANT: without declaring properties (or allowing additionalProperties),
                      // Fastify's serializer may strip fields and return `{}` objects.
                      additionalProperties: true,
                    },
                  },
                },
              },
            },
          },
          401: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              error: { type: 'string' },
            },
          },
        },
      },
      preHandler: authMiddleware(),
    },
    async (request, reply) => {
      const authUser = getAuthUser(request);
      const user = await getUserByFirebaseUid(authUser.uid, authUser.email);

      // Get user's households (may be empty)
      const households = await getUserHouseholds(user.id);

      return reply.send({
        success: true,
        data: {
          id: user.id,
          email: user.email,
          firebaseUid: user.firebaseUid,
          createdAt: user.createdAt,
          households,
        },
      });
    }
  );

  /**
   * POST /auth/sync
   * Sync Firebase user with database
   * Called after successful Firebase authentication
   * Optionally accepts referralCode in body to process referral
   */
  app.post(
    '/sync',
    {
      schema: {
        description: 'Sync Firebase user with database. Called after successful Firebase authentication. Optionally accepts referralCode in body.',
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        body: {
          type: 'object',
          properties: {
            referralCode: { type: 'string', maxLength: 20 },
          },
          // Allow empty object when no referralCode is provided
          additionalProperties: false,
        },
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              data: {
                type: 'object',
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  email: { type: 'string', format: 'email' },
                  emailVerified: { type: 'boolean' },
                  createdAt: { type: 'string', format: 'date-time' },
                  householdId: { type: 'string', format: 'uuid' },
                },
              },
            },
          },
          401: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              error: { type: 'string' },
            },
          },
        },
      },
      preHandler: authMiddleware({ requireEmailVerified: false }),
    },
    async (request, reply) => {
      const authUser = getAuthUser(request);
      const body = request.body as { referralCode?: string } | undefined;
      const referralCode = body?.referralCode;

      // Create or get user
      const user = await getUserByFirebaseUid(authUser.uid, authUser.email);

      // Process referral code if provided (only for users without existing referral record)
      // The processReferralCode function already handles duplicate checks and validation
      if (referralCode) {
        // Check if user already has a referral record
        const existingReferral = await prisma.referral.findUnique({
          where: {
            referredId: user.id,
          },
        });

        // Process referral if user doesn't have one yet
        // Also check if user was created recently (within 5 minutes) to avoid processing for very old users
        const hasNoReferralRecord = !existingReferral;
        const wasCreatedRecently = user.createdAt && 
          new Date().getTime() - new Date(user.createdAt).getTime() < 300000; // 5 minutes threshold
        
        if (hasNoReferralRecord && wasCreatedRecently) {
          try {
            console.log(`[Referral] Processing referral code ${referralCode} for user ${user.id}`);
            const referrerId = await processReferralCode(referralCode, user.id);
            if (referrerId) {
              console.log(`[Referral] Successfully processed referral: ${referrerId} -> ${user.id}`);
            } else {
              console.log(`[Referral] Referral code ${referralCode} is invalid or already processed`);
            }
          } catch (error) {
            // Log error but don't fail signup - referral is not critical
            console.error('[Referral] Error processing referral code:', error);
          }
        } else {
          if (existingReferral) {
            console.log(`[Referral] User ${user.id} already has a referral record (referrer: ${existingReferral.referrerId}), skipping`);
          } else if (!wasCreatedRecently) {
            console.log(`[Referral] User ${user.id} was created more than 5 minutes ago, skipping referral processing`);
          }
        }
      }

      // Create personal household automatically if it doesn't exist
      // This ensures users always have a household from the first login
      const household = await getOrCreatePersonalHousehold(user.id, user.email);

      return reply.send({
        success: true,
        data: {
          id: user.id,
          email: user.email,
          emailVerified: authUser.emailVerified,
          createdAt: user.createdAt,
          householdId: household.id, // Return household ID so frontend can save it
        },
      });
    }
  );
}






 + '0'.repeat(32) + '
  /**
   * GET /auth/me
   * Get current user info
   * Returns user's households (if any)
   */
  app.get(
    '/me',
    {
      schema: {
        description: 'Get current authenticated user info',
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              data: {
                type: 'object',
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  email: { type: 'string', format: 'email' },
                  firebaseUid: { type: 'string' },
                  createdAt: { type: 'string', format: 'date-time' },
                  households: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string', format: 'uuid' },
                        name: { type: 'string' },
                        role: { type: 'string' },
                        joinedAt: { type: 'string', format: 'date-time' },
                        createdAt: { type: 'string', format: 'date-time' },
                        updatedAt: { type: 'string', format: 'date-time' },
                      },
                      // IMPORTANT: without declaring properties (or allowing additionalProperties),
                      // Fastify's serializer may strip fields and return `{}` objects.
                      additionalProperties: true,
                    },
                  },
                },
              },
            },
          },
          401: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              error: { type: 'string' },
            },
          },
        },
      },
      preHandler: authMiddleware(),
    },
    async (request, reply) => {
      const authUser = getAuthUser(request);
      const user = await getUserByFirebaseUid(authUser.uid, authUser.email);

      // Get user's households (may be empty)
      const households = await getUserHouseholds(user.id);

      return reply.send({
        success: true,
        data: {
          id: user.id,
          email: user.email,
          firebaseUid: user.firebaseUid,
          createdAt: user.createdAt,
          households,
        },
      });
    }
  );

  /**
   * POST /auth/sync
   * Sync Firebase user with database
   * Called after successful Firebase authentication
   * Optionally accepts referralCode in body to process referral
   */
  app.post(
    '/sync',
    {
      schema: {
        description: 'Sync Firebase user with database. Called after successful Firebase authentication. Optionally accepts referralCode in body.',
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        body: {
          type: 'object',
          properties: {
            referralCode: { type: 'string', maxLength: 20 },
          },
          // Allow empty object when no referralCode is provided
          additionalProperties: false,
        },
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              data: {
                type: 'object',
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  email: { type: 'string', format: 'email' },
                  emailVerified: { type: 'boolean' },
                  createdAt: { type: 'string', format: 'date-time' },
                  householdId: { type: 'string', format: 'uuid' },
                },
              },
            },
          },
          401: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              error: { type: 'string' },
            },
          },
        },
      },
      preHandler: authMiddleware({ requireEmailVerified: false }),
    },
    async (request, reply) => {
      const authUser = getAuthUser(request);
      const body = request.body as { referralCode?: string } | undefined;
      const referralCode = body?.referralCode;

      // Create or get user
      const user = await getUserByFirebaseUid(authUser.uid, authUser.email);

      // Process referral code if provided (only for users without existing referral record)
      // The processReferralCode function already handles duplicate checks and validation
      if (referralCode) {
        // Check if user already has a referral record
        const existingReferral = await prisma.referral.findUnique({
          where: {
            referredId: user.id,
          },
        });

        // Process referral if user doesn't have one yet
        // Also check if user was created recently (within 5 minutes) to avoid processing for very old users
        const hasNoReferralRecord = !existingReferral;
        const wasCreatedRecently = user.createdAt && 
          new Date().getTime() - new Date(user.createdAt).getTime() < 300000; // 5 minutes threshold
        
        if (hasNoReferralRecord && wasCreatedRecently) {
          try {
            console.log(`[Referral] Processing referral code ${referralCode} for user ${user.id}`);
            const referrerId = await processReferralCode(referralCode, user.id);
            if (referrerId) {
              console.log(`[Referral] Successfully processed referral: ${referrerId} -> ${user.id}`);
            } else {
              console.log(`[Referral] Referral code ${referralCode} is invalid or already processed`);
            }
          } catch (error) {
            // Log error but don't fail signup - referral is not critical
            console.error('[Referral] Error processing referral code:', error);
          }
        } else {
          if (existingReferral) {
            console.log(`[Referral] User ${user.id} already has a referral record (referrer: ${existingReferral.referrerId}), skipping`);
          } else if (!wasCreatedRecently) {
            console.log(`[Referral] User ${user.id} was created more than 5 minutes ago, skipping referral processing`);
          }
        }
      }

      // Create personal household automatically if it doesn't exist
      // This ensures users always have a household from the first login
      const household = await getOrCreatePersonalHousehold(user.id, user.email);

      return reply.send({
        success: true,
        data: {
          id: user.id,
          email: user.email,
          emailVerified: authUser.emailVerified,
          createdAt: user.createdAt,
          householdId: household.id, // Return household ID so frontend can save it
        },
      });
    }
  );
}






 + '0'.repeat(128);
    const rateLimit = { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } };

    app.post('/register', rateLimit, async (request, reply) => {
      const parsed = credentials.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ success: false, error: 'Invalid credentials' });
      const { email, password } = parsed.data;
      const existing = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, select: { id: true } });
      if (existing) return reply.code(409).send({ success: false, error: 'Account unavailable' });
      const localPasswordHash = await hashPassword(password);
      try {
        const user = await prisma.user.create({
          data: { email, firebaseUid: 'local:' + randomUUID(), localPasswordHash },
          select: { id: true, firebaseUid: true, email: true },
        });
        await getOrCreatePersonalHousehold(user.id, user.email);
        return reply.code(201).send({ success: true, data: { token: issueLocalToken(user.firebaseUid) } });
      } catch (error) {
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
          return reply.code(409).send({ success: false, error: 'Account unavailable' });
        }
        throw error;
      }
    });

    app.post('/login', rateLimit, async (request, reply) => {
      const parsed = credentials.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ success: false, error: 'Invalid credentials' });
      const { email, password } = parsed.data;
      const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true, firebaseUid: true, localPasswordHash: true } });
      const valid = await verifyPassword(password, user?.localPasswordHash ?? dummyHash);
      if (!valid || !user?.localPasswordHash || !user.firebaseUid.startsWith('local:')) {
        return reply.code(401).send({ success: false, error: 'Invalid credentials' });
      }
      await getOrCreatePersonalHousehold(user.id, user.email);
      return reply.send({ success: true, data: { token: issueLocalToken(user.firebaseUid) } });
    });
  }

  /**
   * GET /auth/me
   * Get current user info
   * Returns user's households (if any)
   */
  app.get(
    '/me',
    {
      schema: {
        description: 'Get current authenticated user info',
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              data: {
                type: 'object',
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  email: { type: 'string', format: 'email' },
                  firebaseUid: { type: 'string' },
                  createdAt: { type: 'string', format: 'date-time' },
                  households: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'string', format: 'uuid' },
                        name: { type: 'string' },
                        role: { type: 'string' },
                        joinedAt: { type: 'string', format: 'date-time' },
                        createdAt: { type: 'string', format: 'date-time' },
                        updatedAt: { type: 'string', format: 'date-time' },
                      },
                      // IMPORTANT: without declaring properties (or allowing additionalProperties),
                      // Fastify's serializer may strip fields and return `{}` objects.
                      additionalProperties: true,
                    },
                  },
                },
              },
            },
          },
          401: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              error: { type: 'string' },
            },
          },
        },
      },
      preHandler: authMiddleware(),
    },
    async (request, reply) => {
      const authUser = getAuthUser(request);
      const user = await getUserByFirebaseUid(authUser.uid, authUser.email);

      // Get user's households (may be empty)
      const households = await getUserHouseholds(user.id);

      return reply.send({
        success: true,
        data: {
          id: user.id,
          email: user.email,
          firebaseUid: user.firebaseUid,
          createdAt: user.createdAt,
          households,
        },
      });
    }
  );

  /**
   * POST /auth/sync
   * Sync Firebase user with database
   * Called after successful Firebase authentication
   * Optionally accepts referralCode in body to process referral
   */
  app.post(
    '/sync',
    {
      schema: {
        description: 'Sync Firebase user with database. Called after successful Firebase authentication. Optionally accepts referralCode in body.',
        tags: ['Auth'],
        security: [{ bearerAuth: [] }],
        body: {
          type: 'object',
          properties: {
            referralCode: { type: 'string', maxLength: 20 },
          },
          // Allow empty object when no referralCode is provided
          additionalProperties: false,
        },
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              data: {
                type: 'object',
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  email: { type: 'string', format: 'email' },
                  emailVerified: { type: 'boolean' },
                  createdAt: { type: 'string', format: 'date-time' },
                  householdId: { type: 'string', format: 'uuid' },
                },
              },
            },
          },
          401: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
              error: { type: 'string' },
            },
          },
        },
      },
      preHandler: authMiddleware({ requireEmailVerified: false }),
    },
    async (request, reply) => {
      const authUser = getAuthUser(request);
      const body = request.body as { referralCode?: string } | undefined;
      const referralCode = body?.referralCode;

      // Create or get user
      const user = await getUserByFirebaseUid(authUser.uid, authUser.email);

      // Process referral code if provided (only for users without existing referral record)
      // The processReferralCode function already handles duplicate checks and validation
      if (referralCode) {
        // Check if user already has a referral record
        const existingReferral = await prisma.referral.findUnique({
          where: {
            referredId: user.id,
          },
        });

        // Process referral if user doesn't have one yet
        // Also check if user was created recently (within 5 minutes) to avoid processing for very old users
        const hasNoReferralRecord = !existingReferral;
        const wasCreatedRecently = user.createdAt && 
          new Date().getTime() - new Date(user.createdAt).getTime() < 300000; // 5 minutes threshold
        
        if (hasNoReferralRecord && wasCreatedRecently) {
          try {
            console.log(`[Referral] Processing referral code ${referralCode} for user ${user.id}`);
            const referrerId = await processReferralCode(referralCode, user.id);
            if (referrerId) {
              console.log(`[Referral] Successfully processed referral: ${referrerId} -> ${user.id}`);
            } else {
              console.log(`[Referral] Referral code ${referralCode} is invalid or already processed`);
            }
          } catch (error) {
            // Log error but don't fail signup - referral is not critical
            console.error('[Referral] Error processing referral code:', error);
          }
        } else {
          if (existingReferral) {
            console.log(`[Referral] User ${user.id} already has a referral record (referrer: ${existingReferral.referrerId}), skipping`);
          } else if (!wasCreatedRecently) {
            console.log(`[Referral] User ${user.id} was created more than 5 minutes ago, skipping referral processing`);
          }
        }
      }

      // Create personal household automatically if it doesn't exist
      // This ensures users always have a household from the first login
      const household = await getOrCreatePersonalHousehold(user.id, user.email);

      return reply.send({
        success: true,
        data: {
          id: user.id,
          email: user.email,
          emailVerified: authUser.emailVerified,
          createdAt: user.createdAt,
          householdId: household.id, // Return household ID so frontend can save it
        },
      });
    }
  );
}






