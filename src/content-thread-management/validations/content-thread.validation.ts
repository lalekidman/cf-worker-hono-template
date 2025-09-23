import { z } from 'zod';

export const contentThreadInsertDataSchema = z.object({
  title: z.string()
    .min(1, 'Title is required')
    .max(500, 'Title must be less than 500 characters')
    .trim(),
  channelId: z.string()
    .min(1, 'Channel ID is required')
    .uuid('Channel ID must be a valid UUID'),
  communityId: z.string()
    .min(1, 'Community ID is required')
    .uuid('Community ID must be a valid UUID'),
  userId: z.string()
    .min(1, 'User ID is required')
    .uuid('User ID must be a valid UUID'),
  contentId: z.string().uuid('Content ID must be a valid UUID').optional(),
});

export const contentThreadUpdateDataSchema = z.object({
  title: z.string()
    .min(1, 'Title is required')
    .max(500, 'Title must be less than 500 characters')
    .trim()
    .optional(),
  channelId: z.string()
    .min(1, 'Channel ID is required')
    .uuid('Channel ID must be a valid UUID')
    .optional(),
  communityId: z.string()
    .min(1, 'Community ID is required')
    .uuid('Community ID must be a valid UUID')
    .optional(),
  userId: z.string()
    .min(1, 'User ID is required')
    .uuid('User ID must be a valid UUID')
    .optional(),
  contentId: z.string().uuid('Content ID must be a valid UUID').optional(),
});

export const contentThreadFiltersSchema = z.object({
  communityId: z.string().uuid('Community ID must be a valid UUID').optional(),
  channelId: z.string().uuid('Channel ID must be a valid UUID').optional(),
  userId: z.string().uuid('User ID must be a valid UUID').optional(),
  contentId: z.string().uuid('Content ID must be a valid UUID').optional(),
});

export const contentThreadListOptionsSchema = z.object({
  limit: z.number()
    .int('Limit must be an integer')
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit cannot exceed 100')
    .optional(),
  offset: z.number()
    .int('Offset must be an integer')
    .min(0, 'Offset must be non-negative')
    .optional(),
  orderBy: z.enum(['createdAt', 'updatedAt', 'title']).optional(),
  orderDirection: z.enum(['asc', 'desc']).optional(),
});

export const contentThreadIdSchema = z.object({
  id: z.string()
    .min(1, 'ID is required')
    .uuid('ID must be a valid UUID'),
});

export const contentThreadCommunityIdSchema = z.object({
  communityId: z.string()
    .min(1, 'Community ID is required')
    .uuid('Community ID must be a valid UUID'),
});

export const contentThreadChannelIdSchema = z.object({
  channelId: z.string()
    .min(1, 'Channel ID is required')
    .uuid('Channel ID must be a valid UUID'),
});

export const contentThreadUserIdSchema = z.object({
  userId: z.string()
    .min(1, 'User ID is required')
    .uuid('User ID must be a valid UUID'),
});

export const contentThreadContentIdSchema = z.object({
  contentId: z.string()
    .min(1, 'Content ID is required')
    .uuid('Content ID must be a valid UUID'),
});

export type ContentThreadInsertData = z.infer<typeof contentThreadInsertDataSchema>;
export type ContentThreadUpdateData = z.infer<typeof contentThreadUpdateDataSchema>;
export type ContentThreadFilters = z.infer<typeof contentThreadFiltersSchema>;
export type ContentThreadListOptions = z.infer<typeof contentThreadListOptionsSchema>;
export type ContentThreadId = z.infer<typeof contentThreadIdSchema>;
export type ContentThreadCommunityId = z.infer<typeof contentThreadCommunityIdSchema>;
export type ContentThreadChannelId = z.infer<typeof contentThreadChannelIdSchema>;
export type ContentThreadUserId = z.infer<typeof contentThreadUserIdSchema>;
export type ContentThreadContentId = z.infer<typeof contentThreadContentIdSchema>;