import { router, publicProcedure, protectedProcedure } from '@/apps/integrations/trpc/trpc';
import { ServiceFactory } from '@/apps/factories/service.factory';
import {
  contentThreadInsertDataSchema,
  contentThreadUpdateDataSchema,
  contentThreadIdSchema,
  contentThreadCommunityIdSchema,
  contentThreadChannelIdSchema,
  contentThreadUserIdSchema,
  contentThreadContentIdSchema,
  contentThreadFiltersSchema,
  contentThreadListOptionsSchema
} from '../validations';

export const contentThreadRouter = router({
  create: protectedProcedure
    .input(contentThreadInsertDataSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeContentThreadService();
      const entity = await service.create(input);
      return entity.toObject();
    }),

  update: protectedProcedure
    .input(contentThreadIdSchema.merge(contentThreadUpdateDataSchema))
    .mutation(async ({ input, ctx }) => {
      const { id, ...updateData } = input;
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeContentThreadService();
      const entity = await service.update(id, updateData);
      if (!entity) throw new Error('Content thread not found');
      return entity.toObject();
    }),

  get: publicProcedure
    .input(contentThreadIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeContentThreadService();
      const entity = await service.findById(input.id);
      if (!entity) throw new Error('Content thread not found');
      return entity.toObject();
    }),

  getByCommunityId: publicProcedure
    .input(contentThreadCommunityIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeContentThreadService();
      const entities = await service.findByCommunityId(input.communityId);
      return entities.map(entity => entity.toObject());
    }),

  getByChannelId: publicProcedure
    .input(contentThreadChannelIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeContentThreadService();
      const entities = await service.findByChannelId(input.channelId);
      return entities.map(entity => entity.toObject());
    }),

  getByUserId: protectedProcedure
    .input(contentThreadUserIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeContentThreadService();
      const entities = await service.findByUserId(input.userId);
      return entities.map(entity => entity.toObject());
    }),

  getByContentId: publicProcedure
    .input(contentThreadContentIdSchema)
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeContentThreadService();
      const entity = await service.findByContentId(input.contentId);
      if (!entity) throw new Error('Content thread not found');
      return entity.toObject();
    }),

  list: publicProcedure
    .input(contentThreadFiltersSchema.merge(contentThreadListOptionsSchema).optional())
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeContentThreadService();
      const filters = input ? { 
        communityId: input.communityId,
        channelId: input.channelId,
        userId: input.userId,
        contentId: input.contentId
      } : undefined;
      const options = input ? {
        limit: input.limit,
        offset: input.offset,
        orderBy: input.orderBy,
        orderDirection: input.orderDirection
      } : undefined;
      const entities = await service.list(filters, options);
      return entities.map(entity => entity.toObject());
    }),

  count: publicProcedure
    .input(contentThreadFiltersSchema.optional())
    .query(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeContentThreadService();
      const filters = input ? { 
        communityId: input.communityId,
        channelId: input.channelId,
        userId: input.userId,
        contentId: input.contentId
      } : undefined;
      return service.count(filters);
    }),

  delete: protectedProcedure
    .input(contentThreadIdSchema)
    .mutation(async ({ input, ctx }) => {
      const factory = new ServiceFactory(ctx.c);
      const service = factory.makeContentThreadService();
      const success = await service.delete(input.id);
      if (!success) throw new Error('Failed to delete content thread');
      return { success: true };
    }),
});