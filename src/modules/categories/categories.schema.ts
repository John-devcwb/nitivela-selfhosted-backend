import { z } from 'zod';
import { CategoryName, CategoryType } from '../../shared/enums/index.js';

/**
 * Category type enum (INCOME or EXPENSE only for custom)
 */
export const categoryTypeEnum = z.nativeEnum(CategoryType);

/**
 * categoryName: system enum value OR "CUSTOM:<uuid>"
 * Used in Transaction, Budget, RecurringTransaction
 */
export const categoryNameSchema = z.union([
  z.nativeEnum(CategoryName),
  z.string().regex(/^CUSTOM:[0-9a-f-]{36}$/i, 'Invalid custom category id'),
]);
export type CategoryNameInput = z.infer<typeof categoryNameSchema>;

/**
 * Create custom category
 */
export const createCategorySchema = z.object({
  householdId: z.string().uuid().optional(),
  name: z.string().min(1, 'Name is required').max(100, 'Name too long'),
  type: categoryTypeEnum,
  icon: z.string().max(50).optional().nullable(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color').optional().nullable(),
});
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

/**
 * Update custom category (name, icon, color only; type is immutable)
 */
export const updateCategorySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  icon: z.string().max(50).nullable().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color').nullable().optional(),
});
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

export const categoryIdParamSchema = z.object({
  categoryId: z.string().uuid(),
});
export type CategoryIdParam = z.infer<typeof categoryIdParamSchema>;

/**
 * List categories: householdId (optional, defaults to personal), type (optional)
 */
export const listCategoriesQuerySchema = z.object({
  householdId: z.string().uuid().optional(),
  type: categoryTypeEnum.optional(),
});
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;

/**
 * Category stats: householdId optional (system categories default to the
 * personal household; custom categories resolve to their own household)
 */
export const categoryStatsQuerySchema = z.object({
  householdId: z.string().uuid().optional(),
});
export type CategoryStatsQuery = z.infer<typeof categoryStatsQuerySchema>;

/**
 * Adaptive categorization suggestion (REC-014): description + type,
 * householdId optional (defaults to personal).
 */
export const suggestCategorySchema = z.object({
  householdId: z.string().uuid().optional(),
  description: z.string().min(1).max(255),
  type: categoryTypeEnum,
});
export type SuggestCategoryInput = z.infer<typeof suggestCategorySchema>;

/**
 * Fastify response schemas with explicit properties: a bare
 * { type: 'object' } strips every field in serialization.
 */
const categoryBody = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    householdId: { type: 'string' },
    name: { type: 'string' },
    type: { type: 'string', enum: ['INCOME', 'EXPENSE'] },
    color: { type: 'string', nullable: true },
    icon: { type: 'string', nullable: true },
    isSystem: { type: 'boolean' },
  },
} as const;

function categoryDataResponse(data: unknown) {
  return {
    type: 'object',
    properties: { success: { type: 'boolean' }, data },
  } as const;
}

export const categoryResponseSchema = {
  200: categoryDataResponse(categoryBody),
} as const;

export const categoryListResponseSchema = {
  200: categoryDataResponse({ type: 'array', items: categoryBody }),
} as const;

export const categorySuggestResponseSchema = {
  200: categoryDataResponse({
    type: 'object',
    nullable: true,
    properties: {
      categoryName: { type: 'string' },
      basis: { type: 'string' },
      support: { type: 'number' },
    },
  }),
} as const;
