import { z } from 'zod';

// Enums for validation
export const roomTypeSchema = z.enum(['public', 'private', 'direct_message', 'group']);
export const roomStatusSchema = z.enum(['active', 'archived', 'suspended']);

// Room settings schema
export const roomSettingsSchema = z.object({
  maxParticipants: z.number().int().min(2).max(10000).optional(),
  allowGuestAccess: z.boolean().default(false),
  enableTypingIndicators: z.boolean().default(true),
  enableReadReceipts: z.boolean().default(true),
  messageRetentionDays: z.number().int().min(1).max(365).optional(),
  allowFileUploads: z.boolean().default(true),
  allowLinks: z.boolean().default(true),
  enableNotifications: z.boolean().default(true),
  muteNotifications: z.boolean().default(false),
});

// Create chat room schema
export const chatRoomInsertDataSchema = z.object({
  name: z.string()
    .min(1, 'Room name is required')
    .max(100, 'Room name must be less than 100 characters')
    .trim(),
  description: z.string()
    .max(500, 'Description must be less than 500 characters')
    .trim()
    .optional(),
  communityId: z.string()
    .min(1, 'Community ID is required')
    .uuid('Community ID must be a valid UUID'),
  channelId: z.string()
    .uuid('Channel ID must be a valid UUID')
    .optional(),
  ownerId: z.string()
    .min(1, 'Owner ID is required')
    .uuid('Owner ID must be a valid UUID'),
  type: roomTypeSchema.optional().default('public'),
  isPrivate: z.boolean().optional().default(false),
  settings: roomSettingsSchema.optional(),
});

// Update chat room schema
export const chatRoomUpdateDataSchema = z.object({
  name: z.string()
    .min(1, 'Room name is required')
    .max(100, 'Room name must be less than 100 characters')
    .trim()
    .optional(),
  description: z.string()
    .max(500, 'Description must be less than 500 characters')
    .trim()
    .optional(),
  type: roomTypeSchema.optional(),
  isPrivate: z.boolean().optional(),
  settings: roomSettingsSchema.partial().optional(),
});

// Create room from content thread schema
export const createRoomFromContentThreadSchema = z.object({
  contentThreadId: z.string()
    .min(1, 'Content thread ID is required')
    .uuid('Content thread ID must be a valid UUID'),
  name: z.string()
    .min(1)
    .max(100)
    .trim()
    .optional(),
  description: z.string()
    .max(500)
    .trim()
    .optional(),
  settings: chatRoomInsertDataSchema.partial().optional(),
});

// Chat room filters schema
export const chatRoomFiltersSchema = z.object({
  communityId: z.string().uuid('Community ID must be a valid UUID').optional(),
  channelId: z.string().uuid('Channel ID must be a valid UUID').optional(),
  ownerId: z.string().uuid('Owner ID must be a valid UUID').optional(),
  type: roomTypeSchema.optional(),
  status: roomStatusSchema.optional(),
  isPrivate: z.boolean().optional(),
  hasActivity: z.boolean().optional(),
  search: z.string().min(1).max(100).optional(),
});

// Chat room list options schema
export const chatRoomListOptionsSchema = z.object({
  limit: z.number()
    .int('Limit must be an integer')
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit cannot exceed 100')
    .optional(),
  offset: z.number()
    .int('Offset must be an integer')
    .min(0, 'Offset must be non-negative')
    .optional(),
  orderBy: z.enum(['createdAt', 'updatedAt', 'lastActivityAt', 'participantCount', 'name']).optional(),
  orderDirection: z.enum(['asc', 'desc']).optional(),
  includeArchived: z.boolean().optional(),
  includeSuspended: z.boolean().optional(),
});

// Room discovery options schema
export const roomDiscoveryOptionsSchema = z.object({
  communityId: z.string().uuid('Community ID must be a valid UUID').optional(),
  channelId: z.string().uuid('Channel ID must be a valid UUID').optional(),
  includePrivate: z.boolean().optional().default(false),
  onlyActive: z.boolean().optional().default(true),
  sortBy: z.enum(['activity', 'participants', 'recent', 'alphabetical']).optional().default('recent'),
  limit: z.number().int().min(1).max(50).optional().default(20),
});

// ID schemas
export const chatRoomIdSchema = z.object({
  id: z.string()
    .min(1, 'ID is required')
    .uuid('ID must be a valid UUID'),
});

export const chatRoomContentThreadIdSchema = z.object({
  contentThreadId: z.string()
    .min(1, 'Content thread ID is required')
    .uuid('Content thread ID must be a valid UUID'),
});

export const chatRoomCommunityIdSchema = z.object({
  communityId: z.string()
    .min(1, 'Community ID is required')
    .uuid('Community ID must be a valid UUID'),
});

export const chatRoomChannelIdSchema = z.object({
  channelId: z.string()
    .min(1, 'Channel ID is required')
    .uuid('Channel ID must be a valid UUID'),
});

export const chatRoomOwnerIdSchema = z.object({
  ownerId: z.string()
    .min(1, 'Owner ID is required')
    .uuid('Owner ID must be a valid UUID'),
});

export const chatRoomSearchSchema = z.object({
  search: z.string()
    .min(1, 'Search term is required')
    .max(100, 'Search term must be less than 100 characters')
    .trim(),
});

// Type exports
export type ChatRoomInsertData = z.infer<typeof chatRoomInsertDataSchema>;
export type ChatRoomUpdateData = z.infer<typeof chatRoomUpdateDataSchema>;
export type CreateRoomFromContentThread = z.infer<typeof createRoomFromContentThreadSchema>;
export type ChatRoomFilters = z.infer<typeof chatRoomFiltersSchema>;
export type ChatRoomListOptions = z.infer<typeof chatRoomListOptionsSchema>;
export type RoomDiscoveryOptions = z.infer<typeof roomDiscoveryOptionsSchema>;
export type ChatRoomId = z.infer<typeof chatRoomIdSchema>;
export type ChatRoomContentThreadId = z.infer<typeof chatRoomContentThreadIdSchema>;
export type ChatRoomCommunityId = z.infer<typeof chatRoomCommunityIdSchema>;
export type ChatRoomChannelId = z.infer<typeof chatRoomChannelIdSchema>;
export type ChatRoomOwnerId = z.infer<typeof chatRoomOwnerIdSchema>;
export type ChatRoomSearch = z.infer<typeof chatRoomSearchSchema>;