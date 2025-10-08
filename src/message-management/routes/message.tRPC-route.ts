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
  messageListOptionsSchema
} from '../validations';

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
});