import { initTRPC, TRPCError } from '@trpc/server';
import { Context } from 'hono';
import { Env, Variables } from '@/shared/interfaces';
import { handleUserAuth } from '@/apps/integrations/auth/auth';
import { createDB } from '@/apps/database'

export interface TRPCContext {
  c: Context<{ Bindings: Env; Variables: Variables }>;
  user?: any;
  admin?: any;
  db?: any;
}
export const createTRPCContext = async (c: Context): Promise<TRPCContext> => {
  let user = null;
  let admin = null;

  try {
    // Try JWT token first
    if (c.req.header("Authorization")?.startsWith("Bearer ")) {
      user = await handleUserAuth(c);
      c.set("user", user);
      // admin = await handleAdminAuth(c);
    }
  } catch (error) {
    console.warn("tRPC auth context error:", error);
  }

  return {
    c,
    user,
    admin,
    db: createDB(c.env.DB)
  };
};

const t = initTRPC.context<TRPCContext>().create();

export const router = t.router;
export const publicProcedure = t.procedure;

// Authenticated procedure
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({
      code: 'UNAUTHORIZED',
      message: 'You must be logged in to access this resource',
    });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user, // user is now guaranteed to be defined
    },
  });
});