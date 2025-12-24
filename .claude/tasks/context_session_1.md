# Context Session 1 - Email Service Architecture Design

## Session Overview
**Date**: 2025-12-08
**Objective**: Design complete domain architecture for AWS SES email service following Screaming Architecture and Clean Architecture principles
**Service**: `communication-service` (Cloudflare Workers microservice)

## Business Requirements
The communication-service needs to implement AWS SES email functionality with:

### Six Email Streams (SES Configuration Sets)
1. `txn` - Transactional (account, receipts, auth codes)
2. `work` - Workspace activity notifications
3. `community` - Digests, replies, mentions
4. `news` - Newsletter/editorial content
5. `insider` - Promotional emails
6. `apps` - Application-specific notifications

### Core Features
- **Email Sending**: AWS SES v2 HTTP API with SigV4 signing
- **Event Handling**: SNS webhook for delivery events (Delivery, HardBounce, Complaint, Reject, RenderingFailure, DeliveryDelay)
- **Subscription Management**: Handle SNS subscription confirmations
- **Event Persistence**: Store events in D1 database
- **Future**: Templates, suppression lists, List-Unsubscribe headers, metrics

### Technical Context
- **From Domain**: `@10x.io` (all streams use same domain)
- **MAIL FROM**: `mail.10x.io` (custom MAIL FROM for SPF alignment)
- **Region**: `us-east-1`
- **Authentication**: SigV4 signing with IAM users (`ses-sender-prod`, `ses-sender-dev`)
- **Webhook**: `/ses/events` endpoint for SNS notifications
- **Test Endpoint**: `/email-test` for smoke testing

## Architectural Decisions Made

### Domain Structure
**Decision**: Three-domain architecture
1. `email-management` - Core email sending functionality
2. `email-events` - SNS event handling and persistence
3. `email-templates` - Template management (future)

**Rationale**:
- Follows Single Responsibility Principle (each domain has one reason to change)
- `email-management` owns sending logic and email lifecycle
- `email-events` owns external event ingestion and processing
- `email-templates` separated for future extensibility
- Suppression list integrated into `email-events` (closely related to event processing)

### Entity Design
**Decision**: Four primary entities
1. **Email** (email-management domain)
2. **EmailEvent** (email-events domain)
3. **EmailTemplate** (email-templates domain)
4. **SuppressedRecipient** (email-events domain)

### Service Layer
**Decision**: Service per domain + specialized services
- `EmailService` - Orchestrates email sending, tracks emails
- `EmailEventService` - Processes SNS events, manages suppressions
- `EmailTemplateService` - Template CRUD (future)
- `SESClient` - AWS SES integration (infrastructure layer)

### Repository Layer
**Decision**: One repository per entity
- `EmailRepository` - Stores sent email records
- `EmailEventRepository` - Stores delivery/bounce/complaint events
- `SuppressionRepository` - Stores suppressed recipients
- `EmailTemplateRepository` - Template storage (future)

### Integration Layer
**Decision**: `apps/integrations/aws-ses/`
- SES client with SigV4 signing
- Abstracted behind `ISESClient` interface
- Configuration Set management
- Error handling and retry logic

## Key Architectural Patterns Applied

### Clean Architecture Layers
```
Routes (tRPC/REST) 
  → Use-Cases/Services 
    → Entities (business logic)
      → Repositories (data access)
        → Database (D1)
```

### SOLID Principles
- **SRP**: Each domain handles one business capability
- **OCP**: Extension via new domains (templates, analytics)
- **LSP**: Entities extend BaseEntity consistently
- **ISP**: Focused interfaces per service
- **DIP**: Services depend on repository interfaces, not implementations

### Dependency Flow
- **Email-Management**: Independent (core domain)
- **Email-Events**: Can depend on Email-Management (needs Email entity for validation)
- **Email-Templates**: Independent (future)
- **AWS SES Client**: Infrastructure dependency injected into services

## Implementation Plan Status
- [x] Architecture designed
- [x] Domain boundaries defined
- [x] Entity interfaces specified
- [x] Service responsibilities outlined
- [x] Repository schemas designed
- [x] Integration layer planned
- [ ] Implementation (NOT started - plan only)

## Next Steps (For Implementation Phase)
1. Create domain structures (`email-management/`, `email-events/`, `email-templates/`)
2. Implement entities with business logic
3. Create database schemas and migrations
4. Implement repositories
5. Build AWS SES client integration
6. Implement services with proper DI
7. Create tRPC routes and REST webhook endpoint
8. Add to ServiceFactory
9. Write tests
10. Deploy and test with AWS SES sandbox

## Important Notes
- This is ARCHITECTURE DESIGN ONLY - no implementation done
- All code examples in plan are interfaces/pseudocode
- Implementation requires separate task
- Service follows existing monorepo patterns (Hono, tRPC, Drizzle, D1)
- Must use published `@fearlesslittle/10x-client-lib` for cross-service calls (if needed)

## References
- `/Users/lalefabian/Desktop/development/upwork/10x/v2/communication-service/prompt.md`
- Messaging Service entity pattern (similar domain structure)
- Auth Service for external API integration pattern
- Monorepo CLAUDE.md for architectural standards
