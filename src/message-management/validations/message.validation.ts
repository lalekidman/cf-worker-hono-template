import { z } from 'zod';
import { MESSAGE_CONTENT_TYPES } from '@/shared/enums';

// Message location schema
export const messageLocationSchema = z.enum(['organization-channel', 'chat-room', 'direct-message']);

export const messageInsertDataSchema = z.object({
  content: z.string()
    .min(1, 'Message content is required')
    .max(50000, 'Message content must be less than 50000 characters'),
  contentType: z.nativeEnum(MESSAGE_CONTENT_TYPES).optional().default(MESSAGE_CONTENT_TYPES.REGULAR),

  // Message location
  location: messageLocationSchema,

  // Location-specific fields
  organizationId: z.string().uuid('Organization ID must be a valid UUID').nullable().optional(),
  channelId: z.string().uuid('Channel ID must be a valid UUID').nullable().optional(),
  chatRoomId: z.string().uuid('Chat Room ID must be a valid UUID').nullable().optional(),
  threadId: z.string().uuid('Thread ID must be a valid UUID').nullable().optional(),

  // Optional metadata for streaming, AI, etc.
  metadata: z.record(z.any()).nullable().optional(),

  // Attachments (file URLs, image URLs, etc.)
  attachments: z.array(z.string().url('Each attachment must be a valid URL')).optional().default([]),

  parentId: z.string().uuid('Parent ID must be a valid UUID').nullable().optional(),
});

export const messageUpdateDataSchema = z.object({
  content: z.string()
    .min(1, 'Message content is required')
    .max(50000, 'Message content must be less than 50000 characters')
    .optional(),
  contentType: z.nativeEnum(MESSAGE_CONTENT_TYPES).optional(),
  metadata: z.record(z.any()).nullable().optional(),
  attachments: z.array(z.string().url('Each attachment must be a valid URL')).optional(),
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
  location: messageLocationSchema.optional(),
  organizationId: z.string().uuid('Organization ID must be a valid UUID').optional(),
  channelId: z.string().uuid('Channel ID must be a valid UUID').optional(),
  chatRoomId: z.string().uuid('Chat Room ID must be a valid UUID').optional(),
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

export const messageChatRoomIdSchema = z.object({
  chatRoomId: z.string()
    .min(1, 'Chat Room ID is required')
    .uuid('Chat Room ID must be a valid UUID'),
});

export const messageOrganizationIdSchema = z.object({
  organizationId: z.string()
    .min(1, 'Organization ID is required')
    .uuid('Organization ID must be a valid UUID'),
});

export const messageChannelIdSchema = z.object({
  channelId: z.string()
    .min(1, 'Channel ID is required')
    .uuid('Channel ID must be a valid UUID'),
});

export const messageOrganizationChannelSchema = z.object({
  organizationId: z.string()
    .min(1, 'Organization ID is required')
    .uuid('Organization ID must be a valid UUID'),
  channelId: z.string()
    .min(1, 'Channel ID is required')
    .uuid('Channel ID must be a valid UUID'),
});

// Relay pagination schema
export const relayPaginationArgsSchema = z.object({
  first: z.number().int().min(1).max(100).optional(),
  after: z.string().optional(),
  last: z.number().int().min(1).max(100).optional(),
  before: z.string().optional(),
  orderBy: z.enum(['asc', 'desc']).optional(),
});

export const messageListRelaySchema = z.object({
  paginationArgs: relayPaginationArgsSchema.optional(),
  filters: messageFiltersSchema.optional(),
});

// Message status schema for watermark-style tracking
export const messageStatusQuerySchema = z.object({
  targetId: z.string().min(1, 'Target ID is required'),
  userId: z.string().uuid('User ID must be a valid UUID').optional(),
});

export type MessageInsertData = z.infer<typeof messageInsertDataSchema>;
export type MessageUpdateData = z.infer<typeof messageUpdateDataSchema>;
export type MessageListOptions = z.infer<typeof messageListOptionsSchema>;
export type MessageFilters = z.infer<typeof messageFiltersSchema>;
export type MessageId = z.infer<typeof messageIdSchema>;
export type MessageThreadId = z.infer<typeof messageThreadIdSchema>;
export type MessageAuthorId = z.infer<typeof messageAuthorIdSchema>;
export type MessageParentId = z.infer<typeof messageParentIdSchema>;
export type MessageChatRoomId = z.infer<typeof messageChatRoomIdSchema>;
export type MessageOrganizationId = z.infer<typeof messageOrganizationIdSchema>;
export type MessageChannelId = z.infer<typeof messageChannelIdSchema>;
export type MessageOrganizationChannel = z.infer<typeof messageOrganizationChannelSchema>;
export type MessageListRelay = z.infer<typeof messageListRelaySchema>;
export type MessageStatusQuery = z.infer<typeof messageStatusQuerySchema>;