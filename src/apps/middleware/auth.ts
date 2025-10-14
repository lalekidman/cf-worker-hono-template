import { createMiddleware } from "hono/factory";
import { Env, Variables } from "@/shared/interfaces";
import { ResponseHandler } from "@/shared/response-handler";
import { handleUserAuth } from "@/apps/integrations/auth/auth";
export const authMiddleware = createMiddleware<{
  Bindings: Env;
  Variables: Variables;
}>(async (c, next) => {
  try {
    return await handleUserAuth(c, next);
  } catch (error) {
    console.error("Auth middleware error:", error);
    return ResponseHandler.unauthorized(c, "Unauthorized - Session verification failed", error);
  }
});
