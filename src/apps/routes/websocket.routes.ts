import { Hono } from 'hono';
import { Context } from 'hono';
import { ServiceFactory } from '../factories/service.factory';
import { authMiddleware } from '../middleware/auth';

export function createWebSocketRoutes() {
  const app = new Hono<{ Bindings: CloudflareBindings }>();

  app.use(authMiddleware);
  // WebSocket connection endpoint for room messaging
  app.get('/organizations/:organizationId', async (c: Context) => {
    const organizationId = c.req.param('organizationId');
    const channelId = c.req.query('channel_id');
    const user = c.get('user');
    const factory = new ServiceFactory(c);
    const service = factory.makeMessageService();
    const targetId = service.notificationService.makeTargetId({
      location: 'organization-channel',
      organizationId,
      channelId
    });
    // should I get all of the 

    
    if (!organizationId || !targetId) {
      return c.json({ error: 'organizationId is required' }, 400);
    }

    // // Validate threadId format (should be UUID)
    // const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    // if (!uuidRegex.test(threadId)) {
    //   return c.json({ error: 'Invalid thread ID format' }, 400);
    // }

    // Get Durable Object instance for this room
    const durableObjectId = c.env.MESSAGE_ROOM_DO.idFromName(targetId);
    const durableObject = c.env.MESSAGE_ROOM_DO.get(durableObjectId);

    // Forward the request to the Durable Object
    const url = new URL(c.req.url);
    url.pathname = '/websocket';
    url.searchParams.set('target_id', targetId);
    url.searchParams.set('user', JSON.stringify(user));

    return durableObject.fetch(url.toString(), c.req.raw);
  });
  return app;
}