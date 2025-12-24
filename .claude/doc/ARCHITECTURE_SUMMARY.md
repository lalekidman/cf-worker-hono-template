# Communication Service - Architecture Summary

**Quick Reference Guide**

---

## Domain Architecture Decision

### Three-Domain Structure (RECOMMENDED)

```
communication-service/
├── email-management/        ← Core sending & tracking
├── email-events/            ← SNS events & suppression
└── email-templates/         ← Template system (future)
```

**Rationale**: Each domain has a single responsibility, can evolve independently, and follows SOLID principles.

---

## Entity Design

### 1. Email Entity (email-management)
**Responsibility**: Email business rules and lifecycle

**Key Properties**:
- Recipients (to, cc, bcc)
- Content (subject, htmlBody, textBody)
- Stream (txn, work, community, news, insider, apps)
- Status (pending → sent/failed)
- SES metadata (messageId, sesRequestId)

**Business Logic**:
- `validateRecipients()` - RFC 5322 email validation
- `validateContent()` - Ensure HTML or text exists
- `canSend()` - Overall send validation
- `markAsSent()` / `markAsFailed()` - Status transitions

---

### 2. EmailEvent Entity (email-events)
**Responsibility**: SES event processing and suppression logic

**Key Properties**:
- Event type (Delivery, Bounce, Complaint, Reject, etc.)
- Event payloads (bounce, complaint, delivery, etc.)
- Processing status

**Business Logic**:
- `isBounce()` / `isHardBounce()` / `isSoftBounce()`
- `isComplaint()`
- `shouldSuppress()` - Returns true for hard bounces and complaints
- `getAffectedRecipients()` - Extract all affected emails

---

### 3. SuppressedRecipient Entity (email-events)
**Responsibility**: Suppression list management

**Key Properties**:
- Email address (unique)
- Reason (BOUNCE, COMPLAINT, MANUAL)
- Suppression timestamps

**Business Logic**:
- `isSuppressed()` - Check active suppression
- `suppress()` / `unsuppress()` - Lifecycle management

---

## Service Layer Design

### EmailService (email-management)
**Responsibilities**:
- Orchestrate email sending via AWS SES
- Track email records in database
- Provide query methods (by ID, organization, user, stream)
- Calculate stream statistics

**Key Methods**:
```typescript
sendEmail(input: ISendEmailInput): Promise<ISendEmailResult>
findById(id: string): Promise<IEmailEntity | null>
findByMessageId(messageId: string): Promise<IEmailEntity | null>
getStreamStats(stream: EmailStream): Promise<Stats>
```

**Dependencies**:
- `EmailRepository` (data access)
- `ISESClient` (AWS SES integration)

---

### EmailEventService (email-events)
**Responsibilities**:
- Handle SNS notifications (SubscriptionConfirmation, Notification)
- Parse and persist SES events
- Trigger suppression logic for hard bounces and complaints
- Provide event query methods

**Key Methods**:
```typescript
handleSNSNotification(notification: ISNSNotification): Promise<void>
findByMessageId(messageId: string): Promise<IEmailEventEntity[]>
getDeliverabilityStats(timeRange): Promise<Stats>
```

**Dependencies**:
- `EmailEventRepository` (data access)
- `SuppressionService` (suppression management)

---

### SuppressionService (email-events)
**Responsibilities**:
- Manage suppression list (add/remove)
- Check if recipient is suppressed
- Prevent duplicate suppressions

**Key Methods**:
```typescript
suppress(input: { email, reason, eventId }): Promise<void>
isSuppressed(email: string): Promise<boolean>
unsuppress(email: string, userId: string): Promise<void>
```

---

## Repository Layer

### Database Tables

**emails**:
- Stores sent email records
- Indexes: messageId, status, stream, organizationId, userId, sentAt

**email_events**:
- Stores SES events (delivery, bounce, complaint, etc.)
- Indexes: messageId, recipient, eventType, eventTimestamp, processed

**suppressed_recipients**:
- Stores suppression list
- Unique index on email address

---

## Integration Layer

### SESClient (AWS SES)
**Location**: `src/apps/integrations/aws-ses/`

**Responsibilities**:
- SigV4 signing for AWS API calls
- SES v2 HTTP API integration
- Email sending (simple and raw)
- Configuration Set management

**Interface**:
```typescript
interface ISESClient {
  sendEmail(request: ISendEmailRequest): Promise<ISendEmailResponse>
  sendRawEmail(rawMessage: string, configSet: string): Promise<ISendEmailResponse>
}
```

**Implementation**: Uses `aws4fetch` library for SigV4 signing

---

## API Layer

### tRPC Routes (Primary API)

**Email Router** (`/trpc/email.*`):
- `send` - Send email
- `findById` - Get email by ID
- `listByOrganization` - List emails for org (paginated)
- `getStreamStats` - Statistics per stream

**EmailEvent Router** (`/trpc/emailEvent.*`):
- `findByMessageId` - Get events for message
- `listByRecipient` - Event history for recipient
- `getDeliverabilityStats` - Deliverability metrics

---

### REST Routes (Webhooks Only)

**SNS Webhook** (`/ses/events`):
- Handles SNS SubscriptionConfirmation
- Handles SNS Notification (SES events)
- **CRITICAL**: Must validate SNS signature (security)

**Test Endpoint** (`/email-test`):
- Smoke test email sending
- Uses AWS simulator addresses

---

## Email Streams (Configuration Sets)

| Stream | From Address | Display Name | Use Case |
|--------|-------------|--------------|----------|
| `txn` | notify@10x.io | 10x Notifications | Transactional (account, receipts, auth codes) |
| `work` | updates@10x.io | 10x Workspace Updates | Workspace activity |
| `community` | digest@10x.io | 10x Community | Digests, replies, mentions |
| `news` | hello@10x.io | 10x News | Newsletter/editorial |
| `insider` | hi@10x.io | 10x Insider | Promotional |
| `apps` | notify@10x.io | 10x Apps | App-specific notifications |

**All streams use**:
- SES identity: `10x.io`
- MAIL FROM: `mail.10x.io`
- Region: `us-east-1`

---

## Dependency Flow (Clean Architecture)

```
┌─────────────────────────────────────────────────┐
│         API Layer (Routes/Controllers)          │
│  - tRPC Routes (email.*, emailEvent.*)          │
│  - REST Webhook (/ses/events)                   │
└───────────────────┬─────────────────────────────┘
                    │ (calls)
                    ▼
┌─────────────────────────────────────────────────┐
│        Use-Case Layer (Services)                │
│  - EmailService (send, query)                   │
│  - EmailEventService (process events)           │
│  - SuppressionService (manage suppressions)     │
└───────────────────┬─────────────────────────────┘
                    │ (uses)
                    ▼
┌─────────────────────────────────────────────────┐
│      Entity Layer (Business Logic)              │
│  - Email (validation, lifecycle)                │
│  - EmailEvent (event processing logic)          │
│  - SuppressedRecipient (suppression rules)      │
└───────────────────┬─────────────────────────────┘
                    │ (stored via)
                    ▼
┌─────────────────────────────────────────────────┐
│     Repository Layer (Data Access)              │
│  - EmailRepository                              │
│  - EmailEventRepository                         │
│  - SuppressionRepository                        │
└───────────────────┬─────────────────────────────┘
                    │ (persists to)
                    ▼
┌─────────────────────────────────────────────────┐
│     Infrastructure (D1, AWS SES)                │
│  - D1 Database (emails, events, suppressions)   │
│  - SESClient (AWS SES v2 API)                   │
└─────────────────────────────────────────────────┘
```

**Key Principle**: Dependencies ALWAYS point inward (toward business logic).

---

## SOLID Principles Applied

### Single Responsibility Principle (SRP)
- `Email entity` → Email business rules ONLY
- `EmailService` → Email sending orchestration ONLY
- `EmailEventService` → Event processing ONLY
- `SuppressionService` → Suppression logic ONLY

### Open/Closed Principle (OCP)
- Add new domains (templates, analytics) WITHOUT modifying existing code
- Extend event types WITHOUT changing core event entity

### Liskov Substitution Principle (LSP)
- All entities extend `BaseEntity` with consistent behavior
- All repositories extend `BaseRepositoryService`

### Interface Segregation Principle (ISP)
- `ISESClient` - Focused SES interface (only send methods)
- `IEmailService` - Focused email operations
- `IEmailEventService` - Focused event operations

### Dependency Inversion Principle (DIP)
- `EmailService` depends on `ISESClient` interface, NOT concrete SES client
- `EmailService` depends on `IEmailRepository` interface, NOT concrete repository
- `ServiceFactory` injects dependencies (Dependency Injection)

---

## Critical Implementation Notes

### 1. SNS Signature Validation
**SECURITY CRITICAL**: SNS webhook MUST validate message signatures before processing.

**Why**: Prevents malicious actors from spoofing SES events.

**Implementation**: Fetch signing certificate from `SigningCertURL`, verify signature matches message.

Reference: https://docs.aws.amazon.com/sns/latest/dg/sns-verify-signature-of-message.html

---

### 2. Environment Variables

**Required**:
- `AWS_REGION` = `us-east-1`
- `AWS_ACCESS_KEY_ID` (secret)
- `AWS_SECRET_ACCESS_KEY` (secret)

**Setup**:
```bash
# Add region to wrangler.jsonc vars
# Add secrets via CLI
wrangler secret put AWS_ACCESS_KEY_ID
wrangler secret put AWS_SECRET_ACCESS_KEY
```

---

### 3. Suppression Logic

**Automatic Suppression**:
- Hard bounces (Permanent) → Auto-suppress
- Complaints → Auto-suppress
- Soft bounces (Transient) → Do NOT suppress (temporary issue)

**Flow**:
1. EmailEventService receives SNS notification
2. Parses event into EmailEventEntity
3. Calls `entity.shouldSuppress()` → returns true for hard bounce/complaint
4. Calls `SuppressionService.suppress()` to add to list
5. Marks event as processed

**Before Sending**:
```typescript
// Future enhancement: Check suppression before sending
const isSuppressed = await suppressionService.isSuppressed(email);
if (isSuppressed) {
  throw new Error('Recipient is suppressed');
}
```

---

### 4. Error Handling

**SES Errors**:
- `429 Throttling` → Exponential backoff retry
- `400 Invalid Email` → Mark as failed, store error
- `503 Service Unavailable` → Retry with backoff

**Database Errors**:
- Transaction failures → Retry
- Constraint violations → Handle gracefully (e.g., duplicate suppression)

**Event Processing Errors**:
- Malformed payload → Log and skip (don't crash)
- Suppression failure → Log but don't block event persistence

---

### 5. Performance Considerations

**Critical Indexes**:
```sql
-- MUST HAVE for performance
CREATE INDEX idx_emails_message_id ON emails(message_id);
CREATE INDEX idx_email_events_message_id ON email_events(message_id);
CREATE INDEX idx_email_events_recipient ON email_events(recipient);
CREATE UNIQUE INDEX idx_suppressed_recipients_email ON suppressed_recipients(email);
```

**Query Optimization**:
- Use relay pagination for large result sets
- Limit time range queries (default: last 30 days)
- Consider KV caching for suppression list (future)

---

## Implementation Sequence

### Phase 1: Foundation
1. Create `email-management` domain structure
2. Implement Email entity
3. Create database schema and migration
4. Implement EmailRepository

### Phase 2: AWS SES Integration
1. Create `apps/integrations/aws-ses/`
2. Implement SESClient with SigV4 signing
3. Implement EmailService
4. Test with AWS simulator addresses

### Phase 3: Email API
1. Create tRPC routes
2. Update ServiceFactory
3. Add test endpoint
4. Deploy to dev and test

### Phase 4: Event Handling
1. Create `email-events` domain structure
2. Implement EmailEvent and SuppressedRecipient entities
3. Create database schemas and migrations
4. Implement repositories

### Phase 5: Event Processing
1. Implement EmailEventService
2. Implement SuppressionService
3. Create SNS webhook endpoint
4. Test subscription confirmation

### Phase 6: AWS Configuration
1. Create SNS topic `ses-events-prod`
2. Subscribe webhook endpoint
3. Configure SES Configuration Sets with event destinations
4. Test event flow end-to-end

---

## Testing Strategy

### Unit Tests
- Entity validation logic
- Service methods (mock dependencies)
- Repository queries

### Integration Tests
- Email sending flow (service → SES → DB)
- Event processing flow (SNS → service → DB → suppression)
- Suppression check before send

### E2E Tests
- Send email → Receive delivery event → Store event
- Send to bad address → Receive bounce → Auto-suppress
- Query event history → Verify pagination

---

## Monitoring & Alerts

### Metrics to Track
- Email send success rate (by stream)
- Email send latency (p50, p95, p99)
- Bounce rate (hard vs soft)
- Complaint rate (CRITICAL: must stay < 0.1%)
- Event processing latency

### Alerts
- **CRITICAL**: Complaint rate > 0.1%
- **WARNING**: Bounce rate > 5%
- **WARNING**: SES API errors > threshold
- **INFO**: New suppression added

---

## Future Enhancements

### Templates (Phase 7)
- Create `email-templates` domain
- Variable substitution engine
- Template versioning (A/B testing)
- Preview rendering

### List-Unsubscribe (Phase 8)
- Add `List-Unsubscribe` header
- Add `List-Unsubscribe-Post` header (one-click)
- Implement unsubscribe endpoint
- Sync with SES Subscriptions feature

### Analytics (Phase 9)
- Aggregate deliverability metrics
- Track open/click rates (requires SES tracking)
- Stream performance dashboard
- Trend analysis

### Queue System (Phase 10)
- Email queue for retry logic
- Rate limiting per stream
- Scheduled email sending
- Priority queues

---

## Quick Command Reference

```bash
# Development
npm run dev

# Database
npm run db:generate    # Generate migration from schema
npm run db:migrate     # Run migrations locally

# Deployment
npm run deploy:dev     # Deploy to dev
npm run deploy         # Deploy to prod

# Secrets
wrangler secret put AWS_ACCESS_KEY_ID
wrangler secret put AWS_SECRET_ACCESS_KEY
```

---

## Key Files to Reference

- **Full Plan**: `.claude/doc/email-service-architecture-plan.md` (76KB)
- **Context**: `.claude/tasks/context_session_1.md`
- **Requirements**: `prompt.md`

---

**Document Version**: 1.0  
**Last Updated**: 2025-12-08  
**Status**: DESIGN PHASE - AWAITING APPROVAL
