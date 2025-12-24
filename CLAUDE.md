# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Service Overview

**communication-service** is a Cloudflare Workers microservice built with **Screaming Architecture** principles. This service is a template/starter service within the v2 monorepo, ready for implementing communication-related business domains (messaging, notifications, activity feeds, etc.).

**Current Status**: Template service with base infrastructure in place but no business domains implemented yet.

## Technology Stack

- **Runtime**: Cloudflare Workers
- **Framework**: Hono.js (HTTP routing and middleware)
- **API Layer**: tRPC (primary), REST (deprecated/legacy support)
- **Database**: Drizzle ORM + Cloudflare D1 (SQLite)
- **Authentication**: JWT with JOSE library, KV caching for JWKS
- **Validation**: Zod schemas
- **Type Safety**: TypeScript with generated CloudflareBindings

## Development Commands

```bash
# Start development server (port 9002)
npm run dev

# Type generation (run after wrangler.jsonc changes)
npm run typegen

# Database operations
npm run db:generate           # Generate Drizzle migrations from schema
npm run db:migrate            # Apply migrations locally
npm run db:migrate:prod       # Apply migrations to production

# Deployment
npm run deploy                # Deploy to production
```

## Project Structure

```
src/
├── app.ts                    # Main Hono app setup with middleware
├── index.ts                  # Cloudflare Worker entry point
├── trpc-router.ts            # tRPC router aggregator (currently empty)
├── rest-router.ts            # REST router aggregator (currently empty)
│
├── {domain-name}/            # 🎯 BUSINESS DOMAINS (create as needed)
│   ├── entities/             # Domain entities with business logic
│   ├── use-cases/            # Application services
│   ├── controllers/          # HTTP handlers (REST only)
│   ├── routes/               # API route definitions
│   └── validations/          # Zod validation schemas
│
├── apps/                     # 🔧 INFRASTRUCTURE LAYER
│   ├── database/
│   │   ├── schemas/          # Drizzle table definitions
│   │   └── repositories/     # Data access layer
│   ├── integrations/
│   │   ├── auth/             # JWT authentication
│   │   └── trpc/             # tRPC configuration
│   ├── middleware/           # CORS, auth middleware
│   └── factories/            # Service dependency injection
│
└── shared/                   # 🔄 SHARED UTILITIES
    ├── utils/
    │   ├── entities/         # Base entity patterns
    │   ├── repository/       # Base repository classes
    │   ├── pagination/       # Relay-spec cursor pagination
    │   └── services/         # Base service classes
    ├── response-handler/     # Standardized API responses
    └── interfaces/           # Common type definitions
```

## Authentication

This service uses JWT-based authentication with KV caching:

### User Authentication Flow
1. Extract JWT from `Authorization: Bearer <token>` header
2. Fetch JWKS from KV cache (key: `PUBLIC_JWKS`)
3. If not cached, fetch from `AUTH_SERVICE` at `/auth/user/jwks`
4. Verify JWT using JOSE library
5. Cache user data in KV for 1 hour (key: `jwt_user-{userId}-{iat}`)

### Admin Authentication Flow
Similar to user auth but uses:
- KV key: `ADMIN_PUBLIC_JWKS`
- JWKS endpoint: `/auth/admin/jwks`
- Cache key: `jwt_admin-{userId}-{iat}`

### tRPC Procedures
- **`publicProcedure`**: No authentication required
- **`protectedProcedure`**: Requires valid JWT, `ctx.user` guaranteed to be defined

### Middleware Usage
For REST routes, use the auth middleware:
```typescript
import { authMiddleware } from '@/apps/middleware/auth';
app.use('/protected/*', authMiddleware);
```

## Environment Configuration

### Local Development
- `DB`: Cloudflare D1 binding (local)
- `JWT_AUTH_KV`: KV namespace for JWKS and user caching
- `AUTH_SERVICE`: Service binding to auth-service

### Dev Environment (`wrangler.jsonc` env.dev)
- Database: `applications` (ID: f8d20196-0e14-4830-82b2-9a843a069934)
- KV Namespace: `JWT_AUTH_KV` (ID: 69214c4210384966913ba169e5518ebf)
- Service Binding: `auth-service-dev`
- Route: `dev-api.10x.io/applications/*`

### Environment Variables
- `NODE_ENV`: `local` | `development` | `production`
- `BASE_URL`: Base URL for JWT audience/issuer validation
- `URL_PATH_PREFIX`: Path prefix for routing (e.g., `/applications`)
- `DROP_FIRST_SEGMENT`: `"true"` | `"false"` - whether to drop first URL segment

## Creating New Business Domains

This service is a template. To add a communication-related domain (e.g., messaging, notifications):

### 1. Create Domain Structure
```bash
mkdir -p src/{domain-name}/{entities,use-cases,controllers,routes,validations}
```

### 2. Implement Layers (in order)
1. **Entities**: Business logic, validation, domain rules
   - Create `entities/interfaces.ts`, `entities/entity.ts`, `entities/index.ts`
   - Use entity factory pattern: `make{Domain}Entity`

2. **Use-Cases**: Application services
   - Create `use-cases/interfaces.ts`, `use-cases/service.ts`
   - Extend `BaseService<T, Entity>`

3. **Database**: Schemas and repositories
   - Create `apps/database/schemas/{domain}.schema.ts`
   - Create `apps/database/repositories/{domain}.repository.service.ts`
   - Extend `BaseRepositoryService<T>`

4. **API**: Routes and validations
   - Create `validations/{domain}.validation.ts` (Zod schemas)
   - Create `routes/{domain}.tRPC-route.ts` (primary)
   - Create `routes/{domain}.routes.ts` (legacy REST, if needed)
   - Create `controllers/{domain}.controller.ts` (REST only)

### 3. Register in Service Factory
Add to `apps/factories/service.factory.ts`:
```typescript
private _{domain}Service: {Domain}Service | null = null;

make{Domain}Service(): {Domain}Service {
  if (!this._{domain}Service) {
    const repository = new {Domain}RepositoryService(this.db);
    this._{domain}Service = new {Domain}Service(repository);
  }
  return this._{domain}Service;
}
```

### 4. Add to Root Routers
- **tRPC**: Update `src/trpc-router.ts`
- **REST**: Update `src/rest-router.ts` (if using REST)

## Architectural Patterns

### Entity Base Pattern
All entities inherit:
```typescript
{
  id: text (PK, nanoid/UUID)
  createdAt: timestamp
  updatedAt: timestamp
  _v: integer (version for optimistic locking)
}
```

### Dependency Direction Rules
- ✅ Routes → Use-Cases → Entities
- ❌ Entities NEVER import from use-cases or infrastructure
- ❌ Use-cases NEVER import from routes or controllers

### Service Pattern
Services extend `BaseService` and provide:
- `findById(id)`: Find entity or return null
- `findByIdStrict(id)`: Find entity or throw error
- `deleteById(id)`: Delete by ID
- `isNotEmpty(data)`: Validation helper

### Repository Pattern
- Repositories extend `BaseRepositoryService`
- Implement domain-specific interfaces
- Never accessed directly from routes (always through services)

## Inter-Service Communication

When calling other services, use the `@fearlesslittle/10x-client-lib` NPM package:

```typescript
import { AuthClient } from '@fearlesslittle/10x-client-lib/client/auth';

// In use-case layer
const authClient = new AuthClient(env.AUTH_SERVICE, userToken);
const profile = await authClient.getUserProfile();
```

**Never** import from local file paths:
```typescript
// ❌ WRONG
import { AuthClient } from '../../../10x-client-lib/...'

// ✅ CORRECT
import { AuthClient } from '@fearlesslittle/10x-client-lib/client/auth'
```

## Database Migrations

1. Modify schema in `apps/database/schemas/*.schema.ts`
2. Generate migration: `npm run db:generate`
3. Review migration in `migrations/` directory
4. Apply locally: `npm run db:migrate`
5. Apply to production: `npm run db:migrate:prod`

## Path Aliases

Import using `@/` prefix:
```typescript
import { ServiceFactory } from '@/apps/factories/service.factory';
import { ResponseHandler } from '@/shared/response-handler';
import { BaseService } from '@/shared/utils/services/service';
```

## Guidelines

Detailed implementation guides are available in the `guidelines/` directory:
- `screaming-architecture-implementation.md`: Core architecture concepts
- `module-creation.md`: Step-by-step module creation
- `templates-and-patterns.md`: Code templates and examples
- `quick-reference.md`: Quick reference cheat sheet

## Anti-Patterns to Avoid

❌ Business logic in routes/controllers
❌ Direct database access in use-cases (use repositories)
❌ Framework imports in entities
❌ Missing repository pattern
❌ Importing from local `10x-client-lib` paths

## Service Bindings

This service has the following bindings configured:

- **AUTH_SERVICE**: Authentication service for JWT verification and user data
- **DB**: D1 database binding
- **JWT_AUTH_KV**: KV namespace for JWKS and user caching

## Next Steps

This is a template service. To make it functional:

1. Define communication-related business domains (e.g., messaging, notifications)
2. Create domain modules following the screaming architecture pattern
3. Implement database schemas and migrations
4. Create tRPC routes for domain operations
5. Update service name and metadata in `package.json` and `wrangler.jsonc`
6. Deploy to dev environment for testing
