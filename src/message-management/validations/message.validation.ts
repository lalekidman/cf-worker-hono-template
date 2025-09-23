import { z } from 'zod';
import { MESSAGE_CONTENT_TYPES } from '@/shared/enums';

export const messageInsertDataSchema = z.object({
  text: z.string()
    .min(1, 'Message text is required')
    .max(10000, 'Message text must be less than 10000 characters')
    .trim(),
  json: z.any().optional(),
  contentType: z.nativeEnum(MESSAGE_CONTENT_TYPES).optional().default(MESSAGE_CONTENT_TYPES.REGULAR),
  authorId: z.string()
    .min(1, 'Author ID is required')
    .uuid('Author ID must be a valid UUID'),
  threadId: z.string()
    .min(1, 'Thread ID is required')
    .uuid('Thread ID must be a valid UUID'),
  parentId: z.string().uuid('Parent ID must be a valid UUID').optional(),
});

export const messageUpdateDataSchema = z.object({
  text: z.string()
    .min(1, 'Message text is required')
    .max(10000, 'Message text must be less than 10000 characters')
    .trim()
    .optional(),
  json: z.any().optional(),
  contentType: z.nativeEnum(MESSAGE_CONTENT_TYPES).optional(),
  published: z.boolean().optional(),
  edited: z.boolean().optional(),
  deleted: z.boolean().optional(),
});

export const messageListOptionsSchema = z.object({
  limit: z.number()
    .int('Limit must be an integer')
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit cannot exceed 100')
    .optional(),
  offset: z.number()
    .int('Offset must be an integer')
    .min(0, 'Offset must be non-negative')
    .optional(),
  orderBy: z.enum(['createdAt', 'updatedAt', 'publishedAt']).optional(),
  orderDirection: z.enum(['asc', 'desc']).optional(),
  includeDeleted: z.boolean().optional(),
  includeUnpublished: z.boolean().optional(),
});

export const messageFiltersSchema = z.object({
  authorId: z.string().uuid('Author ID must be a valid UUID').optional(),
  threadId: z.string().uuid('Thread ID must be a valid UUID').optional(),
  parentId: z.string().uuid('Parent ID must be a valid UUID').optional(),
  contentType: z.nativeEnum(MESSAGE_CONTENT_TYPES).optional(),
  published: z.boolean().optional(),
  deleted: z.boolean().optional(),
  search: z.string().min(1).max(100).optional(),
});

export const messageIdSchema = z.object({
  id: z.string()
    .min(1, 'ID is required')
    .uuid('ID must be a valid UUID'),
});

export const messageThreadIdSchema = z.object({
  threadId: z.string()
    .min(1, 'Thread ID is required')
    .uuid('Thread ID must be a valid UUID'),
});

export const messageAuthorIdSchema = z.object({
  authorId: z.string()
    .min(1, 'Author ID is required')
    .uuid('Author ID must be a valid UUID'),
});

export const messageParentIdSchema = z.object({
  parentId: z.string()
    .min(1, 'Parent ID is required')
    .uuid('Parent ID must be a valid UUID'),
});

export type MessageInsertData = z.infer<typeof messageInsertDataSchema>;
export type MessageUpdateData = z.infer<typeof messageUpdateDataSchema>;
export type MessageListOptions = z.infer<typeof messageListOptionsSchema>;
export type MessageFilters = z.infer<typeof messageFiltersSchema>;
export type MessageId = z.infer<typeof messageIdSchema>;
export type MessageThreadId = z.infer<typeof messageThreadIdSchema>;
export type MessageAuthorId = z.infer<typeof messageAuthorIdSchema>;
export type MessageParentId = z.infer<typeof messageParentIdSchema>;