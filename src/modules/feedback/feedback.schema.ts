import { z } from 'zod';

/**
 * Create feedback request
 */
export const createFeedbackSchema = z.object({
  score: z.number().int().min(1).max(5),
  feedbackContent: z.string().max(5000).optional(),
});

export type CreateFeedbackInput = z.infer<typeof createFeedbackSchema>;

/**
 * Fastify response schema with explicit properties: a bare
 * { type: 'object' } strips every field in serialization.
 */
export const feedbackResponseSchema = {
  201: {
    type: 'object',
    properties: {
      success: { type: 'boolean' },
      data: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          email: { type: 'string' },
          score: { type: 'number' },
          feedbackContent: { type: 'string', nullable: true },
          createdAt: { type: 'string' },
        },
      },
    },
  },
} as const;
