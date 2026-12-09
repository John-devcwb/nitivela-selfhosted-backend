import type { FastifyRequest, FastifyReply } from 'fastify';
import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import { verifyLocalToken } from '../auth/token.js';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { getFirebaseAuth } from '../config/firebase.js';
import { UnauthorizedError, InvalidTokenError, EmailNotVerifiedError } from '../errors/index.js';

/**
 * Authenticated user context injected into requests
 */
export interface AuthUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

/**
 * Extend Fastify request to include auth user
 */
declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthUser;
  }
}

/**
 * Extract Bearer token from Authorization header
 */
function extractBearerToken(request: FastifyRequest): string | null {
  const authHeader = request.headers.authorization;
  if (!authHeader) {
    return null;
  }

  const [scheme, token] = authHeader.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    return null;
  }

  return token;
}

/**
 * Authentication middleware
 * Verifies Firebase ID token and injects authUser into request
 *
 * Options:
 * - requireEmailVerified: Require email to be verified (default: true)
 */
export function authMiddleware(options: { requireEmailVerified?: boolean } = {}) {
  const { requireEmailVerified = true } = options;

  return async function authenticate(
    request: FastifyRequest,
    _reply: FastifyReply
  ): Promise<void> {
    // Extract token from header
    const token = extractBearerToken(request);
    if (!token) {
      throw new UnauthorizedError('Bearer token required');
    }

    if (env.AUTH_MODE === 'local') {
      let uid: string;
      try {
        uid = verifyLocalToken(token);
      } catch {
        throw new InvalidTokenError();
      }
      const user = await prisma.user.findUnique({
        where: { firebaseUid: uid },
        select: { firebaseUid: true, email: true, localPasswordHash: true },
      });
      if (!user?.localPasswordHash || !user.firebaseUid.startsWith('local:')) {
        throw new InvalidTokenError();
      }
      // Local accounts are authenticated by password, not external email verification.
      request.authUser = { uid: user.firebaseUid, email: user.email, emailVerified: false };
      return;
    }

    // Verify token with Firebase
    let decodedToken: DecodedIdToken;
    try {
      const auth = getFirebaseAuth();
      decodedToken = await auth.verifyIdToken(token);
    } catch (error) {
      request.log.warn({ error }, 'Token verification failed');
      throw new InvalidTokenError();
    }

    // Check email verification if required
    if (requireEmailVerified && !decodedToken.email_verified) {
      throw new EmailNotVerifiedError();
    }

    // Validate email is present (required for user creation)
    if (!decodedToken.email) {
      throw new UnauthorizedError('Email is required for authentication');
    }

    // Inject auth user into request
    request.authUser = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      emailVerified: decodedToken.email_verified || false,
    };
  };
}

/**
 * Get authenticated user from request
 * Throws if user is not authenticated
 */
export function getAuthUser(request: FastifyRequest): AuthUser {
  if (!request.authUser) {
    throw new UnauthorizedError('Authentication required');
  }
  return request.authUser;
}







