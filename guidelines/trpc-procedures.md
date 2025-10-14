# Message Management tRPC Procedures

This document provides comprehensive documentation for all tRPC procedures in the Message Management domain.

**Route File**: `src/message-management/routes/message.tRPC-route.ts`

---

## Table of Contents

- [create](#create)
- [update](#update)
- [get](#get)
- [publish](#publish)
- [unpublish](#unpublish)
- [markAsEdited](#markasedited)
- [delete](#delete)
- [restore](#restore)
- [listRelay](#listrelay)
- [getMessageStatus](#getmessagestatus)

---

## create

**Type**: `mutation`
**Access**: Protected (requires authentication)
**Line**: 20-31

Creates a new message with the authenticated user as the author.

### Input Schema
```typescript
messageInsertDataSchema
```

### Behavior
- Automatically sets `authorId` from authenticated user context
- Creates message entity via `MessageService.create()`
- Returns serialized message object

### Returns
```typescript
MessageObject
```

### Example Usage
```typescript
const message = await trpc.message.create.mutate({
  content: "Hello, world!",
  contentType: "text",
  chatRoomId: "room-123",
  // authorId is automatically set
});
```

---

## update

**Type**: `mutation`
**Access**: Protected (requires authentication)
**Line**: 33-42

Updates an existing message by ID.

### Input Schema
```typescript
messageIdSchema.merge(messageUpdateDataSchema)
```

### Behavior
- Extracts `id` from input and passes remaining data as update payload
- Throws error if message not found
- Returns updated message entity

### Returns
```typescript
MessageObject
```

### Throws
- `Error`: "Message not found" if ID doesn't exist

### Example Usage
```typescript
const updated = await trpc.message.update.mutate({
  id: "msg-123",
  content: "Updated content",
  contentType: "text"
});
```

---

## get

**Type**: `query`
**Access**: Public
**Line**: 44-52

Retrieves a single message by ID.

### Input Schema
```typescript
messageIdSchema
```

### Behavior
- Fetches message via `MessageService.findById()`
- Throws error if message not found

### Returns
```typescript
MessageObject
```

### Throws
- `Error`: "Message not found" if ID doesn't exist

### Example Usage
```typescript
const message = await trpc.message.get.query({
  id: "msg-123"
});
```

---

## publish

**Type**: `mutation`
**Access**: Protected (requires authentication)
**Line**: 54-62

Publishes a message, making it visible/active.

### Input Schema
```typescript
messageIdSchema
```

### Behavior
- Calls `MessageService.publish()` to change message state
- Throws error if message not found

### Returns
```typescript
MessageObject
```

### Throws
- `Error`: "Message not found" if ID doesn't exist

### Example Usage
```typescript
const published = await trpc.message.publish.mutate({
  id: "msg-123"
});
```

---

## unpublish

**Type**: `mutation`
**Access**: Protected (requires authentication)
**Line**: 64-72

Unpublishes a message, making it hidden/inactive.

### Input Schema
```typescript
messageIdSchema
```

### Behavior
- Calls `MessageService.unpublish()` to change message state
- Throws error if message not found

### Returns
```typescript
MessageObject
```

### Throws
- `Error`: "Message not found" if ID doesn't exist

### Example Usage
```typescript
const unpublished = await trpc.message.unpublish.mutate({
  id: "msg-123"
});
```

---

## markAsEdited

**Type**: `mutation`
**Access**: Protected (requires authentication)
**Line**: 74-82

Marks a message as edited, typically updating an `isEdited` flag or timestamp.

### Input Schema
```typescript
messageIdSchema
```

### Behavior
- Calls `MessageService.markAsEdited()` to update edit status
- Throws error if message not found

### Returns
```typescript
MessageObject
```

### Throws
- `Error`: "Message not found" if ID doesn't exist

### Example Usage
```typescript
const edited = await trpc.message.markAsEdited.mutate({
  id: "msg-123"
});
```

---

## delete

**Type**: `mutation`
**Access**: Protected (requires authentication)
**Line**: 84-92

Soft deletes a message (marks as deleted without removing from database).

### Input Schema
```typescript
messageIdSchema
```

### Behavior
- Calls `MessageService.softDelete()` to mark message as deleted
- Throws error if message not found
- Message can be restored later

### Returns
```typescript
MessageObject
```

### Throws
- `Error`: "Message not found" if ID doesn't exist

### Example Usage
```typescript
const deleted = await trpc.message.delete.mutate({
  id: "msg-123"
});
```

---

## restore

**Type**: `mutation`
**Access**: Protected (requires authentication)
**Line**: 94-102

Restores a soft-deleted message.

### Input Schema
```typescript
messageIdSchema
```

### Behavior
- Calls `MessageService.restore()` to unmark message as deleted
- Throws error if message not found

### Returns
```typescript
MessageObject
```

### Throws
- `Error`: "Message not found" if ID doesn't exist

### Example Usage
```typescript
const restored = await trpc.message.restore.mutate({
  id: "msg-123"
});
```

---

## listRelay

**Type**: `query`
**Access**: Public
**Line**: 104-160

Retrieves a paginated list of messages using Relay cursor-based pagination. Uses Durable Objects for optimized in-memory access when targeting specific rooms/threads.

### Input Schema
```typescript
messageListRelaySchema.optional()
```

### Behavior
1. **Durable Object Path** (preferred for performance):
   - Generates `targetId` from filters (chatRoomId/threadId)
   - Routes request to MessageRoomDO for fast in-memory access
   - Builds query parameters including pagination and filters
   - Falls back to D1 on error

2. **D1 Database Path** (fallback):
   - Used when no targetId available
   - Used for complex filters (organizationId, channelId, location)
   - Used when Durable Object fails
   - Serializes entity nodes before returning

### Input Parameters
- `filters`: Optional filters object
  - `chatRoomId`: Filter by chat room
  - `threadId`: Filter by thread
  - `authorId`: Filter by author
  - `contentType`: Filter by content type
  - `published`: Filter by publish status
- `paginationArgs`: Optional pagination parameters
  - `first`: Number of items after cursor
  - `after`: Cursor for forward pagination
  - `last`: Number of items before cursor
  - `before`: Cursor for backward pagination
  - `orderBy`: Sort order

### Returns
```typescript
{
  edges: Array<{
    cursor: string;
    node: MessageObject;
  }>;
  pageInfo: {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    startCursor?: string;
    endCursor?: string;
  };
}
```

### Example Usage
```typescript
// Forward pagination
const connection = await trpc.message.listRelay.query({
  filters: { chatRoomId: "room-123" },
  paginationArgs: { first: 20 }
});

// Backward pagination
const prevPage = await trpc.message.listRelay.query({
  filters: { chatRoomId: "room-123" },
  paginationArgs: {
    last: 20,
    before: connection.pageInfo.startCursor
  }
});

// With filters
const filtered = await trpc.message.listRelay.query({
  filters: {
    chatRoomId: "room-123",
    authorId: "user-456",
    published: true
  },
  paginationArgs: { first: 10 }
});
```

---

## getMessageStatus

**Type**: `query`
**Access**: Public
**Line**: 162-186

Retrieves message status information from a Durable Object, typically for real-time presence or read receipts.

### Input Schema
```typescript
messageStatusQuerySchema
```

### Input Parameters
- `targetId`: Target ID for the room/thread (required)
- `userId`: Optional user ID to get status for specific user

### Behavior
- Routes request to MessageRoomDO using `targetId`
- Fetches from `/status` endpoint (all users) or `/status/{userId}` (specific user)
- Throws error if Durable Object fails

### Returns
```typescript
// Shape depends on Durable Object implementation
{
  // Typically includes read status, presence, typing indicators, etc.
}
```

### Throws
- `Error`: "Failed to fetch message status" if Durable Object request fails

### Example Usage
```typescript
// Get status for all users in a room
const status = await trpc.message.getMessageStatus.query({
  targetId: "room-123"
});

// Get status for specific user
const userStatus = await trpc.message.getMessageStatus.query({
  targetId: "room-123",
  userId: "user-456"
});
```

---

## Authentication Notes

- **Protected Procedures**: Require valid JWT authentication via middleware
  - `create`, `update`, `publish`, `unpublish`, `markAsEdited`, `delete`, `restore`
  - Access authenticated user via `ctx.c.get('user')`

- **Public Procedures**: No authentication required
  - `get`, `listRelay`, `getMessageStatus`

---

## Performance Optimization

### Durable Objects Integration
The `listRelay` and `getMessageStatus` procedures leverage Cloudflare Durable Objects for:
- **In-memory caching**: Fast access to frequently accessed messages
- **Real-time updates**: Live message status and presence
- **Automatic routing**: Based on `targetId` (chatRoomId or threadId)
- **Fallback resilience**: Automatic D1 fallback on Durable Object errors

### Service Factory Pattern
All procedures use `ServiceFactory` for consistent dependency injection:
```typescript
const factory = new ServiceFactory(ctx.c);
const service = factory.makeMessageService();
```

---

## Error Handling

All procedures follow consistent error handling:
- Throw `Error` with descriptive message when entity not found
- Durable Object errors logged and handled gracefully with fallback
- Service layer errors propagated to client

---

## Related Documentation

- [tRPC Route Pattern](./trpc-route-pattern.md)
- [Screaming Architecture Implementation](./screaming-architecture-implementation.md)
- Message Service Implementation: `src/message-management/use-cases/`
- Validation Schemas: `src/message-management/validations/`
