import { Hono } from 'hono';
import { makeEmailRoutes } from '@/email-management/routes';

export function makeRESTRouter() {
  const app = new Hono<{ Bindings: CloudflareBindings }>();

  // Module routes
  app.route('/emails', makeEmailRoutes());

  return app;
}

export type RESTRouter = ReturnType<typeof makeRESTRouter>;