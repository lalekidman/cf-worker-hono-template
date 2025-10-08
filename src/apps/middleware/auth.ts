import { createMiddleware } from "hono/factory";
import { Env, Variables } from "@/shared/interfaces";
import { ResponseHandler } from "@/shared/response-handler";
import { handleUserAuth } from "@/apps/integrations/auth/auth";
export const authMiddleware = createMiddleware<{
  Bindings: Env;
  Variables: Variables;
}>(async (c, next) => {
  try {
    // Try JWT token first
    if (c.req.header("Authorization")?.startsWith("Bearer ")) {
      return await handleUserAuth(c, next);
    }
    throw new Error("Unauthorized - Session verification failed");
  } catch (error) {
    console.error("Auth middleware error:", error);
    return ResponseHandler.unauthorized(c, "Unauthorized - Session verification failed", error);
  }
});
