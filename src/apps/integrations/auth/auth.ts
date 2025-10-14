import { createLocalJWKSet, jwtVerify, JWTVerifyResult } from 'jose'
import { Context } from "hono";
import { ResponseHandler } from '@/shared/response-handler';
import { AuthClient } from '@fearlesslittle/10x-client-lib/client/auth'
export const makeDecodeJwtHandler = ({
  kvKey,
  urlPath
}: {kvKey: string, urlPath: string}) => {
  return async (token: string, c: Context): Promise<JWTVerifyResult['payload']> => {
    let JWKS;
    if (!token) {
      throw new Error("Unauthorized - No token found");
    }
    c.set('bearer-token', token);
    try {
      // Try to get cached JWKS from KV and use createLocalJWKSet
      JWKS = await c.env.JWT_AUTH_KV.get(kvKey, { type: 'json' });
      if (!JWKS) {
        throw new Error('No cached JWKS found');
      }
    } catch (error) {
      console.log('Using remote JWKS due to:', error);
      try {
        const url = new URL(urlPath, "http://auth-service");
        const response = await c.env.AUTH_SERVICE.fetch(url.toString(), {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });
        if (response.ok) {
          JWKS = await response.json();
          await c.env.JWT_AUTH_KV.put(kvKey, JSON.stringify(JWKS), {
            expirationTtl: 3600 // Cache for 1 hour
          });
        }
      } catch (cacheError) {
        console.warn('Failed to cache JWKS:', cacheError);
      }
    }
    const localJWKS = createLocalJWKSet(JWKS as any);
    
    const decoded = await jwtVerify(token, localJWKS, {
      audience: c.env.BASE_URL,
      issuer: c.env.BASE_URL,
    });
    return decoded.payload;
  }
}

export const handleUserDecodeJwt = makeDecodeJwtHandler({
  kvKey: 'PUBLIC_JWKS',
  urlPath: '/auth/auth/user/jwks',
});
export const handleAdminDecodeJwt = makeDecodeJwtHandler({
  kvKey: 'ADMIN_PUBLIC_JWKS',
  urlPath: '/auth/auth/admin/jwks',
});


/**
 * Extract authentication token from multiple possible sources
 * Priority order:
 * 1. Authorization: Bearer <token> header
 * 2. x-user-token custom header
 * 3. token query parameter
 * 4. WebSocket Sec-WebSocket-Protocol (subprotocol)
 *
 * @param c Hono context
 * @returns Token string or null if not found
 */
export const extractAuthToken = (c: Context): string | null => {
  // 1. Check Authorization Bearer header (standard)
  const authorization = c.req.header("Authorization");
  if (authorization?.startsWith("Bearer ")) {
    return authorization.replace("Bearer ", "");
  }

  // 2. Check x-user-token custom header
  const customHeader = c.req.header("x-user-token");
  if (customHeader) {
    return customHeader;
  }

  // 3. Check token query parameter
  const url = new URL(c.req.url);
  const queryToken = url.searchParams.get("token");
  if (queryToken) {
    return queryToken;
  }

  // 4. Check WebSocket subprotocol (for WebSocket connections)
  const wsProtocol = c.req.header("Sec-WebSocket-Protocol");
  if (wsProtocol) {
    // Format: "access_token, <actual_token>"
    const parts = wsProtocol.split(",").map(p => p.trim());
    if (parts.length === 2 && parts[0] === "access_token") {
      return parts[1];
    }
  }

  return null;
};

export const handleUserAuth = async (c: Context, next?: () => Promise<void>) => {
  const token = extractAuthToken(c);
  if (!token) {
    return ResponseHandler.unauthorized(c, "Unauthorized - No token found");
  }
  const {
    iat,
    exp,
    sub: userId,
  } = await handleUserDecodeJwt(token, c);
  const cacheKey = `jwt_user-${userId}-${iat}`;
  let user = await c.env.JWT_AUTH_KV.get(cacheKey, {
    type: 'json'
  });
  if (!user) {
    const authClient = new AuthClient(c.env.AUTH_SERVICE, token);
    // if no cache found, then fetch the user from the IAM service
    user = await authClient.me();
    if (user) {
      await c.env.JWT_AUTH_KV.put(cacheKey, JSON.stringify(user), {
        expirationTtl: 3600 // Cache for 1 hour
      });
    }
  }
  // for RESTAPI
  if (!!next) {
    if (!user) {
      return ResponseHandler.unauthorized(c, "Unauthorized - User not found");
    }
    c.set("user", user);
    return await next();
  }
  // for tRPC endpoints
  return user;
}