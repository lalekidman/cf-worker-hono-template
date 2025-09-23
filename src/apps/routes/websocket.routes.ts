import { Hono } from 'hono';
import { Context } from 'hono';

export function createWebSocketRoutes() {
  const app = new Hono<{ Bindings: CloudflareBindings }>();

  // WebSocket connection endpoint for room messaging
  app.get('/rooms/:threadId', async (c: Context) => {
    const threadId = c.req.param('threadId');
    
    if (!threadId) {
      return c.json({ error: 'Thread ID is required' }, 400);
    }

    // Validate threadId format (should be UUID)
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(threadId)) {
      return c.json({ error: 'Invalid thread ID format' }, 400);
    }

    // Get Durable Object instance for this room
    const durableObjectId = c.env.MESSAGE_ROOM_DO.idFromName(threadId);
    const durableObject = c.env.MESSAGE_ROOM_DO.get(durableObjectId);

    // Forward the request to the Durable Object
    const url = new URL(c.req.url);
    url.pathname = '/websocket';

    return durableObject.fetch(url.toString(), c.req.raw);
  });

  // Room information endpoint
  app.get('/rooms/:threadId/info', async (c: Context) => {
    const threadId = c.req.param('threadId');
    
    if (!threadId) {
      return c.json({ error: 'Thread ID is required' }, 400);
    }

    // Validate threadId format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(threadId)) {
      return c.json({ error: 'Invalid thread ID format' }, 400);
    }

    try {
      // Get Durable Object instance for this room
      const durableObjectId = c.env.MESSAGE_ROOM_DO.idFromName(threadId);
      const durableObject = c.env.MESSAGE_ROOM_DO.get(durableObjectId);

      // Get room info from Durable Object
      const response = await durableObject.fetch('http://do/room-info');
      const roomInfo = await response.json();

      return c.json({
        threadId,
        ...roomInfo
      });
    } catch (error) {
      console.error('Error getting room info:', error);
      return c.json({ error: 'Failed to get room information' }, 500);
    }
  });

  // Health check for WebSocket service
  app.get('/health', (c: Context) => {
    return c.json({ 
      status: 'healthy',
      service: 'websocket',
      timestamp: new Date().toISOString()
    });
  });

  return app;
}