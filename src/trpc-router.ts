import { createTRPCContext, router } from '@/apps/integrations/trpc/trpc';
import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import { Context } from 'hono';

// Import module routers
import { messageRouter } from '@/message-management/routes/message.tRPC-route';
import { contentThreadRouter } from '@/content-thread-management/routes/content-thread.tRPC-route';
import { chatRoomRouter } from '@/chat-room-management/routes/chat-room.tRPC-route';

export const appRouter = router({
  // message: messageRouter,
  contentThread: contentThreadRouter,
  chatRoom: chatRoomRouter,
  // Add new modules here
});

export type AppRouter = typeof appRouter;

export function createTRPCHandler() {
  return async (c: Context) => {
    const response = await fetchRequestHandler({
      endpoint: '/trpc',
      req: c.req.raw,
      router: appRouter,
      createContext: () => createTRPCContext(c),
      onError: ({ error, path }) => {
        console.error(`tRPC Error on ${path}:`, JSON.stringify(error, null, 2));
      },
    });
    return response;
  };
}