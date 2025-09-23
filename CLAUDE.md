# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

### Local Development
```bash
npm run dev                    # Start development server on port 9002
npm run typegen               # Generate TypeScript types from Cloudflare bindings
```

### Database Operations
```bash
npm run db:generate           # Generate Drizzle migration files
npm run db:migrate            # Apply migrations to local D1 database
npm run db:migrate:prod       # Apply migrations to production D1 database
```

### Deployment
```bash
npm run deploy               # Deploy to Cloudflare Workers with minification
```

## Architecture Overview

This is a Cloudflare Workers application implementing **Screaming Architecture** principles. The business domain ("Messaging") is immediately visible through the folder structure, making the system's purpose clear at first glance.

The service provides comprehensive messaging capabilities including real-time chat, content threads, and message management with support for various content types and publishing workflows.

### Core Technology Stack
- **Runtime**: Cloudflare Workers
- **Framework**: Hono
- **API**: Dual REST + tRPC
- **Database**: Drizzle ORM + D1 (SQLite)
- **Authentication**: JWT with KV caching
- **Validation**: Zod

### Project Structure Philosophy

The architecture separates concerns into three main layers:

1. **Business Domains** (`src/{domain}/`): Contains all business logic for specific domains
   - `message-management/`: Core messaging functionality
   - `content-thread-management/`: Thread organization and management
2. **Infrastructure** (`src/apps/`): Technical concerns like database, middleware, integrations
3. **Shared Utilities** (`src/shared/`): Reusable components across domains
   - `enums/`: Message content types and shared constants

### Path Mapping
Uses TypeScript path mapping with `@/*` pointing to `src/*` for clean imports.

## Key Architectural Patterns

### Entity-Service-Repository Pattern
- **Entities**: Domain objects with business logic in `{domain}/entities/`
- **Services**: Business logic implementations in `{domain}/use-cases/`
- **Repositories**: Data access layer in `src/apps/database/repositories/`

### Dual API Strategy
- **tRPC**: Type-safe RPC for internal/frontend communication at `/trpc/*`
- **REST**: Standard HTTP API at `/` for external integrations
- Both routers are defined at root level (`trpc-router.ts`, `rest-router.ts`)

### Service Factory Pattern
Dependency injection through `ServiceFactory` in `src/apps/factories/service.factory.ts` ensures proper instantiation of services with their dependencies.

### Authentication Architecture
- JWT validation with KV caching for performance
- User context passed through tRPC context
- Protected procedures enforce authentication automatically
- Auth service integration via Cloudflare Service Bindings

## Cloudflare Workers Configuration

### Environment Bindings
- `DB`: D1 database binding
- `JWT_AUTH_KV`: KV namespace for JWT caching
- `AUTH_SERVICE`: Service binding to external auth service
- `ASSETS`: Static assets binding

### Key Environment Variables
- `NODE_ENV`: Environment mode (local/development)
- `BASE_URL`: Base URL for the service
- `URL_PATH_PREFIX`: Path prefix for routing
- `DROP_FIRST_SEGMENT`: Boolean flag for URL segment handling

## Current Business Domains

### Message Management (`src/message-management/`)
- **Entities**: Message domain objects with business logic (publish/unpublish, edit tracking, soft delete)
- **Use Cases**: Message service with CRUD operations, state management, and querying
- **Routes**: tRPC endpoints for all message operations
- **Validations**: Comprehensive Zod schemas for message data
- **Features**: Rich content types, threading, publishing workflow, soft delete

### Content Thread Management (`src/content-thread-management/`)
- **Entities**: Content thread domain objects for organizing conversations
- **Use Cases**: Thread service with CRUD and filtering capabilities
- **Routes**: tRPC endpoints for thread management
- **Validations**: Thread-specific validation schemas
- **Features**: Community/channel organization, user associations

## Adding New Business Domains

When creating a new domain module (e.g., `notification-management`):

1. Create domain structure: `src/notification-management/{entities,use-cases,routes,validations}/`
2. Implement entity layer with base entity inheritance
3. Create service layer extending `BaseService`
4. Add database schema in `src/apps/database/schemas/`
5. Create repository extending `BaseRepositoryService`
6. Register service in `ServiceFactory`
7. Add routes to `trpc-router.ts`

## Database Schema Conventions

All tables must include base entity properties:
- `id`: Primary key (text)
- `createdAt`: Timestamp (integer)
- `updatedAt`: Timestamp (integer)
- `_v`: Version number (integer, default 0)

### Current Schemas
- **Messages**: Comprehensive messaging schema with content types, threading, publishing state
- **Content Threads**: Thread organization with community/channel associations
- **Optimized Indexing**: Compound indexes for efficient querying by thread, author, and state

## Guidelines References

Detailed implementation patterns are available in:
- `guidelines/screaming-architecture-implementation.md` - Complete architecture guide
- `guidelines/module-creation.md` - Step-by-step module creation
- `guidelines/templates-and-patterns.md` - Code templates