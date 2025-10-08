import { router, publicProcedure, protectedProcedure } from '@/apps/integrations/trpc/trpc';
import { ServiceFactory } from '@/apps/factories/service.factory';
import { RoomStatus } from '../entities/interfaces';
import {
  chatRoomInsertDataSchema,
  chatRoomUpdateDataSchema,
  chatRoomIdSchema,
  chatRoomOrganizationIdSchema,
  chatRoomChannelIdSchema,
  chatRoomOwnerIdSchema,
  chatRoomSearchSchema,
  chatRoomFiltersSchema,
  chatRoomListOptionsSchema,
  roomDiscoveryOptionsSchema
} from '../validations';

export const chatRoomRouter = router({
  // Create operations
  create: protectedProcedure
    .input(chatRoomInsertDataSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const entity = await service.create(input);
      return entity.toObject();
    }),

  // Read operations
  get: publicProcedure
    .input(chatRoomIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const entity = await service.findById(input.id);
      if (!entity) throw new Error('Chat room not found');
      return entity.toObject();
    }),

  getByOrganizationId: publicProcedure
    .input(chatRoomOrganizationIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const entities = await service.findByOrganizationId(input.organizationId);
      return entities.map(entity => entity.toObject());
    }),

  getByChannelId: publicProcedure
    .input(chatRoomChannelIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const entities = await service.findByChannelId(input.channelId);
      return entities.map(entity => entity.toObject());
    }),

  getByOwnerId: protectedProcedure
    .input(chatRoomOwnerIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const entities = await service.findByOwnerId(input.ownerId);
      return entities.map(entity => entity.toObject());
    }),

  // Search and discovery
  search: publicProcedure
    .input(chatRoomSearchSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const entities = await service.searchRooms(input.search);
      return entities.map(entity => entity.toObject());
    }),

  discover: publicProcedure
    .input(roomDiscoveryOptionsSchema.optional())
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const entities = await service.discoverRooms(input || {});
      return entities.map(entity => entity.toObject());
    }),

  list: publicProcedure
    .input(chatRoomFiltersSchema.merge(chatRoomListOptionsSchema).optional())
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const filters = input ? {
        organizationId: input.organizationId,
        channelId: input.channelId,
        ownerId: input.ownerId,
        type: input.type,
        status: input.status as RoomStatus | undefined,
        visibility: input.visibility,
        hasActivity: input.hasActivity,
        search: input.search
      } : undefined;
      const options = input ? {
        limit: input.limit,
        offset: input.offset,
        orderBy: input.orderBy,
        orderDirection: input.orderDirection,
        includeArchived: input.includeArchived,
        includeSuspended: input.includeSuspended
      } : undefined;
      const entities = await service.list(filters, options);
      return entities.map(entity => entity.toObject());
    }),

  count: publicProcedure
    .input(chatRoomFiltersSchema.optional())
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const filters = input ? {
        organizationId: input.organizationId,
        channelId: input.channelId,
        ownerId: input.ownerId,
        type: input.type,
        status: input.status as RoomStatus | undefined,
        visibility: input.visibility,
        hasActivity: input.hasActivity,
        search: input.search
      } : undefined;
      return service.count(filters);
    }),

  // Update operations
  update: protectedProcedure
    .input(chatRoomIdSchema.merge(chatRoomUpdateDataSchema))
    .mutation(async ({ input, ctx }) => {
      const { id, ...updateData } = input;
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const entity = await service.update(id, {
        ...updateData,
        settings: updateData.settings ? {
          allowGuestAccess: updateData.settings.allowGuestAccess ?? false,
          enableTypingIndicators: updateData.settings.enableTypingIndicators ?? true,
          enableReadReceipts: updateData.settings.enableReadReceipts ?? true,
          allowFileUploads: updateData.settings.allowFileUploads ?? true,
          allowLinks: updateData.settings.allowLinks ?? true,
          enableNotifications: updateData.settings.enableNotifications ?? true,
          muteNotifications: updateData.settings.muteNotifications ?? false,
          ...updateData.settings
        } : undefined
      });
      if (!entity) throw new Error('Chat room not found');
      return entity.toObject();
    }),

  // Room lifecycle operations
  archive: protectedProcedure
    .input(chatRoomIdSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const entity = await service.archiveRoom(input.id);
      if (!entity) throw new Error('Chat room not found');
      return entity.toObject();
    }),

  activate: protectedProcedure
    .input(chatRoomIdSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const entity = await service.activateRoom(input.id);
      if (!entity) throw new Error('Chat room not found');
      return entity.toObject();
    }),

  suspend: protectedProcedure
    .input(chatRoomIdSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const entity = await service.suspendRoom(input.id);
      if (!entity) throw new Error('Chat room not found');
      return entity.toObject();
    }),

  // Participant management
  addParticipant: protectedProcedure
    .input(chatRoomIdSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const entity = await service.addParticipant(input.id);
      if (!entity) throw new Error('Chat room not found');
      return entity.toObject();
    }),

  removeParticipant: protectedProcedure
    .input(chatRoomIdSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const entity = await service.removeParticipant(input.id);
      if (!entity) throw new Error('Chat room not found');
      return entity.toObject();
    }),

  // Activity tracking
  updateActivity: protectedProcedure
    .input(chatRoomIdSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const entity = await service.updateRoomActivity(input.id);
      if (!entity) throw new Error('Chat room not found');
      return entity.toObject();
    }),

  // Delete operation
  delete: protectedProcedure
    .input(chatRoomIdSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeChatRoomService();
      const success = await service.delete(input.id);
      if (!success) throw new Error('Failed to delete chat room');
      return { success: true };
    }),
});