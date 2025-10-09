import { router, publicProcedure, protectedProcedure } from '@/apps/integrations/trpc/trpc';
import { ServiceFactory } from '@/apps/factories/service.factory';
import {
  messageInsertDataSchema,
  messageUpdateDataSchema,
  messageIdSchema,
  messageThreadIdSchema,
  messageAuthorIdSchema,
  messageParentIdSchema,
  messageChatRoomIdSchema,
  messageOrganizationChannelSchema,
  messageFiltersSchema,
  messageListOptionsSchema,
  messageListRelaySchema,
  MessageFilters
} from '../validations';

/**
 * Generate a target ID for Durable Object routing based on message location and filters
 * @param filters Message filters containing location and ID fields
 * @returns Target ID string or null if not routable to DO
 */
function makeTargetId(filters: MessageFilters): string | null {
  if (filters.location === 'organization-channel' && filters.organizationId && filters.channelId) {
    // For organization-channel: organizationId::channelId
    return `${filters.location}::${filters.organizationId}::${filters.channelId}`;
  } else if (filters.location === 'chat-room' && filters.chatRoomId) {
    // For chat-room: chatRoomId
    return `${filters.location}::${filters.chatRoomId}`;
  } else if (filters.location === 'direct-message' && filters.threadId) {
    // For direct-message: threadId
    return `${filters.location}::${filters.threadId}`;
  } else if (filters.chatRoomId) {
    // Backward compatibility: if only chatRoomId is provided without location
    return `${filters.location}::${filters.chatRoomId}`;
  } else if (filters.threadId) {
    // Backward compatibility: if only threadId is provided without location
    return `${filters.location}::${filters.threadId}`;
  }

  return null;
}

export const messageRouter = router({
  create: protectedProcedure
    .input(messageInsertDataSchema)
    .mutation(async ({ input, ctx }) => {
      const user = ctx.c.get('user');
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeMessageService();
      const entity = await service.create({
        ...input,
        authorId: user?.id,
      });
      return entity.toObject();
    }),

  update: protectedProcedure
    .input(messageIdSchema.merge(messageUpdateDataSchema))
    .mutation(async ({ input, ctx }) => {
      const { id, ...updateData } = input;
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeMessageService();
      const entity = await service.update(id, updateData);
      if (!entity) throw new Error('Message not found');
      return entity.toObject();
    }),

  get: publicProcedure
    .input(messageIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeMessageService();
      const entity = await service.findById(input.id);
      if (!entity) throw new Error('Message not found');
      return entity.toObject();
    }),

  getByThreadId: publicProcedure
    .input(messageThreadIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeMessageService();
      const entities = await service.findByThreadId(input.threadId);
      return entities.map(entity => entity.toObject());
    }),

  getByAuthorId: protectedProcedure
    .input(messageAuthorIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeMessageService();
      const entities = await service.findByAuthorId(input.authorId);
      return entities.map(entity => entity.toObject());
    }),

  getReplies: publicProcedure
    .input(messageParentIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeMessageService();
      const entities = await service.findReplies(input.parentId);
      return entities.map(entity => entity.toObject());
    }),

  getPublishedByThreadId: publicProcedure
    .input(messageThreadIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeMessageService();
      const entities = await service.findPublishedByThreadId(input.threadId);
      return entities.map(entity => entity.toObject());
    }),

  // Location-based endpoints
  getByChatRoomId: publicProcedure
    .input(messageChatRoomIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeMessageService();
      const entities = await service.findByChatRoomId(input.chatRoomId);
      return entities.map(entity => entity.toObject());
    }),

  getByOrganizationChannel: publicProcedure
    .input(messageOrganizationChannelSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeMessageService();
      const entities = await service.findByOrganizationChannel(input.organizationId, input.channelId);
      return entities.map(entity => entity.toObject());
    }),

  publish: protectedProcedure
    .input(messageIdSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeMessageService();
      const entity = await service.publish(input.id);
      if (!entity) throw new Error('Message not found');
      return entity.toObject();
    }),

  unpublish: protectedProcedure
    .input(messageIdSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeMessageService();
      const entity = await service.unpublish(input.id);
      if (!entity) throw new Error('Message not found');
      return entity.toObject();
    }),

  markAsEdited: protectedProcedure
    .input(messageIdSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeMessageService();
      const entity = await service.markAsEdited(input.id);
      if (!entity) throw new Error('Message not found');
      return entity.toObject();
    }),

  softDelete: protectedProcedure
    .input(messageIdSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeMessageService();
      const entity = await service.softDelete(input.id);
      if (!entity) throw new Error('Message not found');
      return entity.toObject();
    }),

  restore: protectedProcedure
    .input(messageIdSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeMessageService();
      const entity = await service.restore(input.id);
      if (!entity) throw new Error('Message not found');
      return entity.toObject();
    }),

  listRelay: publicProcedure
    .input(messageListRelaySchema.optional())
    .query(async ({ input, ctx }) => {
      const filters = input?.filters || {};
      const paginationArgs = input?.paginationArgs || {};

      // Generate target ID for Durable Object routing based on location
      const targetId = makeTargetId(filters);

      // If we have a targetId, use the MessageRoomDO for fast in-memory access
      if (targetId) {
        try {
          // Get Durable Object instance for this room/thread
          const durableObjectId = ctx.c.env.MESSAGE_ROOM_DO.idFromName(targetId);
          const stub = ctx.c.env.MESSAGE_ROOM_DO.get(durableObjectId);

          // Build query parameters
          const params = new URLSearchParams();
          params.set('targetId', targetId); // Pass targetId for D1 loading
          if (paginationArgs.first) params.set('first', String(paginationArgs.first));
          if (paginationArgs.after) params.set('after', paginationArgs.after);
          if (paginationArgs.last) params.set('last', String(paginationArgs.last));
          if (paginationArgs.before) params.set('before', paginationArgs.before);
          if (paginationArgs.orderBy) params.set('orderBy', paginationArgs.orderBy);
          if (filters.authorId) params.set('authorId', filters.authorId);
          if (filters.contentType) params.set('contentType', filters.contentType);
          if (filters.published !== undefined) params.set('published', String(filters.published));

          // Fetch from Durable Object
          const response = await stub.fetch(`http://do/messages?${params.toString()}`);

          if (!response. ok) {
            throw new Error(`Durable Object responded with status ${response.status}`);
          }

          const connection = await response.json();
          return connection;
        } catch (error) {
          console.error('[listRelay] Error fetching from Durable Object, falling back to D1:', error);
          // Fall through to D1 query on error
        }
      }

      // Fallback to D1 database query for:
      // - Queries without chatRoomId/threadId
      // - Queries with other filters (organizationId, channelId, location)
      // - When Durable Object fails
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeMessageService();
      const connection = await service.listRelay(paginationArgs, filters);
      return {
        ...connection,
        edges: connection.edges.map(edge => ({
          ...edge,
          node: edge.node.toObject()
        }))
      };
    }),
});