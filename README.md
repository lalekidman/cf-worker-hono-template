# Messaging Service

A Cloudflare Workers application built with **Screaming Architecture** principles, using Hono, tRPC, Drizzle ORM, and TypeScript.

## 🏗️ Architecture Overview

This project implements **Screaming Architecture** by Uncle Bob, where the business intent is immediately visible through the folder structure. The system screams **"Messaging"** - providing comprehensive messaging capabilities including real-time chat, content threads, and message management.

### Project Structure

```
src/
├── app.ts                           # Main application entry point
├── index.ts                         # Worker entry point  
├── trpc-router.ts                   # tRPC router (root level)
├── rest-router.ts                   # REST router (root level)
├── exports.ts                       # Public API exports
│
├── message-management/              # 🎯 MESSAGE BUSINESS DOMAIN
│   ├── entities/                   # Message entities & business logic
│   ├── use-cases/                  # Message services & operations
│   ├── routes/                     # Message API endpoints (tRPC)
│   └── validations/                # Message input validation
│
├── content-thread-management/       # 🎯 THREAD BUSINESS DOMAIN
│   ├── entities/                   # Content thread entities
│   ├── use-cases/                  # Thread services & operations
│   ├── routes/                     # Thread API endpoints (tRPC)
│   └── validations/                # Thread input validation
│
├── apps/                           # 🔧 INFRASTRUCTURE LAYER
│   ├── database/                   # Database infrastructure
│   │   ├── schemas/               # Drizzle table schemas
│   │   └── services/              # Repository implementations
│   ├── integrations/               # External service integrations
│   ├── middleware/                 # Cross-cutting concerns
│   └── factories/                  # Dependency injection
│
└── shared/                         # 🔄 SHARED UTILITIES
    ├── enums/                      # Message content types
    ├── interfaces/                 # Common interfaces
    ├── utils/                      # Reusable utilities
    └── response-handler/           # Standardized responses
```

## 🚀 Messaging Features

- **📨 Message Management**: Full CRUD operations with rich content support
- **🧵 Content Threads**: Organize conversations around specific topics
- **📝 Content Types**: Support for text, rich text, markdown, images, files, videos, audio, links, polls, and system messages
- **🔒 Publishing Workflow**: Messages can be published/unpublished with approval flow
- **💬 Threading**: Reply-to functionality with parent-child message relationships
- **🗑️ Soft Delete**: Messages can be deleted and restored without data loss
- **✏️ Edit Tracking**: Track when messages have been modified
- **🔍 Advanced Querying**: Find messages by thread, author, content type, and more
- **⚡ Type-Safe API**: Full tRPC integration with runtime validation

## 🚀 Key Benefits

- **Domain-First Organization**: Business logic clearly separated from infrastructure
- **Immediate Understanding**: New developers instantly understand the business domain
- **Scalable Boundaries**: Easy to add new modules or split into microservices
- **Team Autonomy**: Teams can own complete vertical slices
- **Reduced Coupling**: Clear separation between business and technical concerns

## 📋 Quick Start

### Development

```bash
npm install
npm run dev
```

### Deployment

```bash
npm run deploy
```

### Database Management

```bash
# Generate migrations
npm run db:generate

# Apply migrations (local)
npm run db:migrate

# Apply migrations (production)
npm run db:migrate:prod
```

### Type Generation

[Generate/synchronize types based on Worker configuration](https://developers.cloudflare.com/workers/wrangler/commands/#types):

```bash
npm run typegen
```

## 🛠️ Technology Stack

- **Runtime**: Cloudflare Workers
- **Framework**: Hono
- **API**: tRPC (primary) + REST
- **Database**: Drizzle ORM + D1
- **Language**: TypeScript
- **Authentication**: JWT with KV caching
- **Validation**: Zod

## 🏛️ Architecture Principles

### Screaming Architecture Implementation

1. **Business Domains First**: Folder structure reflects business capabilities
2. **Infrastructure Separation**: Technical concerns isolated in `apps/`
3. **Shared Utilities**: Common code centralized in `shared/`
4. **Clear Boundaries**: Each module is self-contained with defined interfaces
5. **Dependency Inversion**: Business logic doesn't depend on infrastructure

### Cloudflare Workers Configuration

Pass `CloudflareBindings` as generics when instantiating Hono:

```ts
// src/app.ts
const app = new Hono<{ Bindings: CloudflareBindings }>()
```

## 📚 Implementation Guidelines

For detailed implementation patterns and migration guides, see:
- `guidelines/screaming-architecture-implementation.md`
- `guidelines/module-creation.md`
- `guidelines/templates-and-patterns.md`

## 🔄 Adding New Business Domains

To add a new business domain (e.g., `notification-management`):

1. Create domain folder: `src/notification-management/`
2. Implement domain layers: `entities/`, `use-cases/`, `routes/`, `validations/`
3. Add infrastructure: database schemas, repositories
4. Update root routers: `trpc-router.ts` and `rest-router.ts`
5. Register services in `apps/factories/service.factory.ts`

## 📡 API Endpoints

### Message Management (tRPC)
- `message.create` - Create new message
- `message.update` - Update message content
- `message.get` - Get message by ID
- `message.getByThreadId` - Get all messages in thread
- `message.getByAuthorId` - Get messages by author
- `message.getReplies` - Get replies to a message
- `message.publish` - Publish message
- `message.unpublish` - Unpublish message
- `message.softDelete` - Soft delete message
- `message.restore` - Restore deleted message

### Content Thread Management (tRPC)
- `contentThread.create` - Create new thread
- `contentThread.update` - Update thread details
- `contentThread.get` - Get thread by ID
- `contentThread.getByCommunityId` - Get threads in community
- `contentThread.getByChannelId` - Get threads in channel
- `contentThread.getByUserId` - Get user's threads
- `contentThread.list` - List threads with filters
- `contentThread.delete` - Delete thread

This architecture makes the system's messaging intent immediately clear while maintaining clean separation of concerns and scalability.
