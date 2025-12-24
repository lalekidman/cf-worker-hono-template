# Communication Service - Email Architecture Implementation Plan

**Service**: `communication-service`  
**Architecture**: Screaming Architecture + Clean Architecture  
**Date**: 2025-12-08  
**Status**: DESIGN PHASE (No Implementation)

---

## Table of Contents
1. [Executive Summary](#executive-summary)
2. [Domain Architecture](#domain-architecture)
3. [Entity Layer Design](#entity-layer-design)
4. [Use-Case/Service Layer](#use-case-service-layer)
5. [Repository Layer](#repository-layer)
6. [Integration Layer](#integration-layer)
7. [API Layer](#api-layer)
8. [Database Schema](#database-schema)
9. [Dependency Injection](#dependency-injection)
10. [Implementation Sequence](#implementation-sequence)
11. [Testing Strategy](#testing-strategy)
12. [Clean Architecture Compliance](#clean-architecture-compliance)

---

## Executive Summary

### Business Context
The `communication-service` implements AWS SES email functionality for the 10x.io platform with six distinct email streams (txn, work, community, news, insider, apps) managed via SES Configuration Sets.

### Architectural Decisions

**Domain Structure**: Three-domain architecture
- `email-management` - Email sending and lifecycle
- `email-events` - SNS event handling and suppression
- `email-templates` - Template management (future extensibility)

**Key Principles Applied**:
- Clean Architecture: Dependencies flow inward (Routes → Services → Entities)
- Screaming Architecture: Directory structure reveals business capabilities
- SOLID: Single responsibility per domain, open for extension
- DIP: Services depend on abstractions (repository interfaces)

**Technology Stack**:
- AWS SES v2 HTTP API with SigV4 signing
- Cloudflare Workers (Hono.js framework)
- Drizzle ORM + D1 (SQLite)
- tRPC (primary API) + REST (webhooks only)
- SNS webhooks for event ingestion

---

## Domain Architecture

### 1. Email-Management Domain

**Responsibility**: Core email sending functionality and email record management

**Directory Structure**:
```
src/email-management/
├── entities/
│   ├── interfaces.ts          # IEmail, IEmailEntity
│   ├── email.entity.ts        # Email business logic
│   └── index.ts
├── use-cases/
│   ├── interfaces.ts          # IEmailService, service DTOs
│   ├── email.service.ts       # Email orchestration service
│   └── index.ts
├── routes/
│   └── email.tRPC-route.ts    # tRPC routes for email operations
└── validations/
    └── email.validation.ts    # Zod schemas for input validation
```

**Business Capabilities**:
- Send emails via AWS SES
- Track email sending status
- Query sent email history
- Validate recipient addresses
- Manage email metadata
- Support all six configuration sets (streams)

**Dependencies**:
- None (core domain, no dependencies on other domains)
- Infrastructure: AWS SES client (injected)

---

### 2. Email-Events Domain

**Responsibility**: SNS event handling, event persistence, and suppression list management

**Directory Structure**:
```
src/email-events/
├── entities/
│   ├── interfaces.ts                  # IEmailEvent, ISuppressedRecipient
│   ├── email-event.entity.ts          # Event business logic
│   ├── suppressed-recipient.entity.ts # Suppression logic
│   └── index.ts
├── use-cases/
│   ├── interfaces.ts                  # Service interfaces
│   ├── email-event.service.ts         # Event processing service
│   ├── suppression.service.ts         # Suppression management
│   └── index.ts
├── routes/
│   ├── email-event.tRPC-route.ts      # tRPC routes (query events)
│   └── sns-webhook.routes.ts          # REST webhook for SNS
└── validations/
    └── email-event.validation.ts      # SNS payload validation
```

**Business Capabilities**:
- Receive SNS notifications (SubscriptionConfirmation, Notification)
- Parse and persist SES events (Delivery, Bounce, Complaint, Reject, etc.)
- Manage suppression list (auto-add bounces/complaints)
- Check recipient against suppression list
- Query event history
- Calculate deliverability metrics (future)

**Dependencies**:
- `email-management` domain (needs Email entity to validate emailId references)

---

### 3. Email-Templates Domain (Future)

**Responsibility**: Email template management and rendering

**Directory Structure**:
```
src/email-templates/
├── entities/
│   ├── interfaces.ts              # IEmailTemplate
│   ├── email-template.entity.ts   # Template validation logic
│   └── index.ts
├── use-cases/
│   ├── interfaces.ts              # IEmailTemplateService
│   ├── email-template.service.ts  # Template CRUD
│   └── index.ts
├── routes/
│   └── email-template.tRPC-route.ts
└── validations/
    └── email-template.validation.ts
```

**Business Capabilities**:
- Create/update/delete email templates
- Variable substitution
- Template versioning
- Preview rendering

**Dependencies**:
- None (independent domain)

---

## Entity Layer Design

### 1. Email Entity (email-management)

**File**: `src/email-management/entities/interfaces.ts`

```typescript
import { IEntityBaseProperties } from "@/shared/utils/entities";

export type EmailStream = 'txn' | 'work' | 'community' | 'news' | 'insider' | 'apps';

export interface IEmail extends IEntityBaseProperties {
  // Recipient information
  to: string;                    // Primary recipient email
  cc: string[];                  // Carbon copy recipients
  bcc: string[];                 // Blind carbon copy recipients
  
  // Sender information
  from: string;                  // From address (e.g., notify@10x.io)
  fromName: string;              // Display name (e.g., "10x Notifications")
  replyTo: string | null;        // Reply-To address (optional)
  
  // Email content
  subject: string;               // Email subject line
  htmlBody: string | null;       // HTML content (optional)
  textBody: string | null;       // Plain text content (optional)
  
  // Stream/Configuration
  stream: EmailStream;           // SES Configuration Set
  
  // Template (future)
  templateId: string | null;     // Reference to EmailTemplate entity
  templateVariables: Record<string, any> | null;
  
  // Metadata
  messageId: string | null;      // SES MessageId (set after sending)
  sesRequestId: string | null;   // SES request ID
  
  // Status tracking
  status: 'pending' | 'sent' | 'failed';
  sentAt: Date | null;           // Timestamp when sent
  failureReason: string | null;  // Error message if failed
  
  // Headers
  headers: Record<string, string> | null;  // Custom headers (e.g., List-Unsubscribe)
  
  // Attachments (future)
  attachments: string[];         // R2 file references
  
  // Audit
  organizationId: string | null; // Organization context (optional)
  userId: string | null;         // User who triggered email (optional)
}

export interface IEmailEntity extends IEntityMethodBaseProperties<IEmail> {
  // Getters
  to: string;
  subject: string;
  stream: EmailStream;
  status: 'pending' | 'sent' | 'failed';
  
  // Validation
  validateRecipients(): boolean;        // Check email format
  validateContent(): boolean;           // Ensure at least HTML or text exists
  canSend(): boolean;                   // Overall send validation
  
  // Lifecycle
  markAsSent(messageId: string, sesRequestId: string): void;
  markAsFailed(reason: string): void;
  
  // Helpers
  getAllRecipients(): string[];         // Combine to, cc, bcc
  getFromAddress(): string;             // Format: "Display Name <email@domain>"
  addHeader(key: string, value: string): void;
  removeHeader(key: string): void;
}
```

**Business Logic in Entity**:
- Email validation (RFC 5322 format)
- Content validation (must have HTML or text)
- Recipient de-duplication
- Status transitions (pending → sent/failed)
- Header management

**File**: `src/email-management/entities/email.entity.ts`

```typescript
import { makeBaseEntity } from "@/shared/utils/entities";
import { IEmail, IEmailEntity, EmailStream } from "./interfaces";
import { nanoid } from "nanoid";

export const makeEmailEntity = (deps: any) =>
  class EmailEntity extends makeBaseEntity(deps) implements IEmailEntity {
    public to: string;
    public cc: string[];
    public bcc: string[];
    public from: string;
    public fromName: string;
    public replyTo: string | null;
    public subject: string;
    public htmlBody: string | null;
    public textBody: string | null;
    public stream: EmailStream;
    public templateId: string | null;
    public templateVariables: Record<string, any> | null;
    public messageId: string | null;
    public sesRequestId: string | null;
    public status: 'pending' | 'sent' | 'failed';
    public sentAt: Date | null;
    public failureReason: string | null;
    public headers: Record<string, string> | null;
    public attachments: string[];
    public organizationId: string | null;
    public userId: string | null;

    constructor(data: Partial<IEmail>) {
      super(data);
      this.to = data.to || '';
      this.cc = data.cc || [];
      this.bcc = data.bcc || [];
      this.from = data.from || '';
      this.fromName = data.fromName || '';
      this.replyTo = data.replyTo || null;
      this.subject = data.subject || '';
      this.htmlBody = data.htmlBody || null;
      this.textBody = data.textBody || null;
      this.stream = data.stream || 'txn';
      this.templateId = data.templateId || null;
      this.templateVariables = data.templateVariables || null;
      this.messageId = data.messageId || null;
      this.sesRequestId = data.sesRequestId || null;
      this.status = data.status || 'pending';
      this.sentAt = data.sentAt || null;
      this.failureReason = data.failureReason || null;
      this.headers = data.headers || null;
      this.attachments = data.attachments || [];
      this.organizationId = data.organizationId || null;
      this.userId = data.userId || null;
    }

    validateRecipients(): boolean {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const allRecipients = this.getAllRecipients();
      
      if (allRecipients.length === 0) return false;
      
      return allRecipients.every(email => emailRegex.test(email));
    }

    validateContent(): boolean {
      return !!(this.htmlBody || this.textBody);
    }

    canSend(): boolean {
      return (
        this.validateRecipients() &&
        this.validateContent() &&
        this.status === 'pending' &&
        !!this.subject
      );
    }

    markAsSent(messageId: string, sesRequestId: string): void {
      this.messageId = messageId;
      this.sesRequestId = sesRequestId;
      this.status = 'sent';
      this.sentAt = new Date();
      this.update();
    }

    markAsFailed(reason: string): void {
      this.status = 'failed';
      this.failureReason = reason;
      this.update();
    }

    getAllRecipients(): string[] {
      const recipients = [this.to, ...this.cc, ...this.bcc];
      return [...new Set(recipients.filter(Boolean))]; // De-duplicate
    }

    getFromAddress(): string {
      return this.fromName ? `${this.fromName} <${this.from}>` : this.from;
    }

    addHeader(key: string, value: string): void {
      if (!this.headers) this.headers = {};
      this.headers[key] = value;
      this.update();
    }

    removeHeader(key: string): void {
      if (this.headers) {
        delete this.headers[key];
        this.update();
      }
    }

    toObject(): IEmail {
      return {
        ...super.toObject(),
        to: this.to,
        cc: this.cc,
        bcc: this.bcc,
        from: this.from,
        fromName: this.fromName,
        replyTo: this.replyTo,
        subject: this.subject,
        htmlBody: this.htmlBody,
        textBody: this.textBody,
        stream: this.stream,
        templateId: this.templateId,
        templateVariables: this.templateVariables,
        messageId: this.messageId,
        sesRequestId: this.sesRequestId,
        status: this.status,
        sentAt: this.sentAt,
        failureReason: this.failureReason,
        headers: this.headers,
        attachments: this.attachments,
        organizationId: this.organizationId,
        userId: this.userId,
      };
    }
  };

// Export instantiated entity (use standard pattern)
export const EmailEntity = makeEmailEntity({ generateId: nanoid });
```

---

### 2. EmailEvent Entity (email-events)

**File**: `src/email-events/entities/interfaces.ts`

```typescript
import { IEntityBaseProperties } from "@/shared/utils/entities";

export type SESEventType = 
  | 'Delivery' 
  | 'Bounce' 
  | 'Complaint' 
  | 'Reject' 
  | 'RenderingFailure' 
  | 'DeliveryDelay'
  | 'Send'
  | 'Open'
  | 'Click';

export type BounceType = 'Permanent' | 'Transient' | 'Undetermined';
export type BounceSubType = 
  | 'General' 
  | 'NoEmail' 
  | 'Suppressed' 
  | 'MailboxFull' 
  | 'MessageTooLarge'
  | 'ContentRejected'
  | 'AttachmentRejected';

export interface IEmailEvent extends IEntityBaseProperties {
  // Email reference
  emailId: string | null;           // Reference to Email entity (may be null if email not tracked)
  messageId: string;                // SES MessageId (primary identifier)
  
  // Event type
  eventType: SESEventType;          // Type of event
  
  // Timestamps
  eventTimestamp: Date;             // When event occurred (from SES)
  receivedAt: Date;                 // When we received the event
  
  // Recipient information
  recipient: string;                // Email address that triggered event
  
  // Event-specific data (stored as JSON for flexibility)
  bounce: {
    bounceType: BounceType;
    bounceSubType: BounceSubType;
    bouncedRecipients: Array<{
      emailAddress: string;
      action: string;
      status: string;
      diagnosticCode: string;
    }>;
    reportingMTA: string;
    timestamp: Date;
  } | null;
  
  complaint: {
    complainedRecipients: Array<{
      emailAddress: string;
    }>;
    timestamp: Date;
    feedbackId: string;
    userAgent: string;
    complaintFeedbackType: string;
  } | null;
  
  delivery: {
    timestamp: Date;
    processingTimeMillis: number;
    recipients: string[];
    smtpResponse: string;
    reportingMTA: string;
  } | null;
  
  reject: {
    reason: string;
  } | null;
  
  renderingFailure: {
    templateName: string;
    errorMessage: string;
  } | null;
  
  deliveryDelay: {
    delayType: string;
    delayedRecipients: Array<{
      emailAddress: string;
      status: string;
      diagnosticCode: string;
    }>;
    timestamp: Date;
  } | null;
  
  // Raw SNS payload (for debugging)
  rawPayload: Record<string, any> | null;
  
  // Processing status
  processed: boolean;               // Has suppression logic been applied?
}

export interface IEmailEventEntity extends IEntityMethodBaseProperties<IEmailEvent> {
  eventType: SESEventType;
  recipient: string;
  messageId: string;
  
  // Type checks
  isBounce(): boolean;
  isHardBounce(): boolean;          // Permanent bounce
  isSoftBounce(): boolean;          // Transient bounce
  isComplaint(): boolean;
  isDelivery(): boolean;
  
  // Suppression logic
  shouldSuppress(): boolean;        // Should this event suppress the recipient?
  markAsProcessed(): void;
  
  // Data extraction
  getAffectedRecipients(): string[];  // All recipients affected by this event
}
```

**File**: `src/email-events/entities/email-event.entity.ts`

```typescript
import { makeBaseEntity } from "@/shared/utils/entities";
import { IEmailEvent, IEmailEventEntity, SESEventType, BounceType } from "./interfaces";
import { nanoid } from "nanoid";

export const makeEmailEventEntity = (deps: any) =>
  class EmailEventEntity extends makeBaseEntity(deps) implements IEmailEventEntity {
    public emailId: string | null;
    public messageId: string;
    public eventType: SESEventType;
    public eventTimestamp: Date;
    public receivedAt: Date;
    public recipient: string;
    public bounce: IEmailEvent['bounce'];
    public complaint: IEmailEvent['complaint'];
    public delivery: IEmailEvent['delivery'];
    public reject: IEmailEvent['reject'];
    public renderingFailure: IEmailEvent['renderingFailure'];
    public deliveryDelay: IEmailEvent['deliveryDelay'];
    public rawPayload: Record<string, any> | null;
    public processed: boolean;

    constructor(data: Partial<IEmailEvent>) {
      super(data);
      this.emailId = data.emailId || null;
      this.messageId = data.messageId || '';
      this.eventType = data.eventType || 'Delivery';
      this.eventTimestamp = data.eventTimestamp || new Date();
      this.receivedAt = data.receivedAt || new Date();
      this.recipient = data.recipient || '';
      this.bounce = data.bounce || null;
      this.complaint = data.complaint || null;
      this.delivery = data.delivery || null;
      this.reject = data.reject || null;
      this.renderingFailure = data.renderingFailure || null;
      this.deliveryDelay = data.deliveryDelay || null;
      this.rawPayload = data.rawPayload || null;
      this.processed = data.processed || false;
    }

    isBounce(): boolean {
      return this.eventType === 'Bounce';
    }

    isHardBounce(): boolean {
      return this.isBounce() && this.bounce?.bounceType === 'Permanent';
    }

    isSoftBounce(): boolean {
      return this.isBounce() && this.bounce?.bounceType === 'Transient';
    }

    isComplaint(): boolean {
      return this.eventType === 'Complaint';
    }

    isDelivery(): boolean {
      return this.eventType === 'Delivery';
    }

    shouldSuppress(): boolean {
      // Suppress on hard bounces and complaints
      return this.isHardBounce() || this.isComplaint();
    }

    markAsProcessed(): void {
      this.processed = true;
      this.update();
    }

    getAffectedRecipients(): string[] {
      if (this.bounce) {
        return this.bounce.bouncedRecipients.map(r => r.emailAddress);
      }
      if (this.complaint) {
        return this.complaint.complainedRecipients.map(r => r.emailAddress);
      }
      if (this.delivery) {
        return this.delivery.recipients;
      }
      if (this.deliveryDelay) {
        return this.deliveryDelay.delayedRecipients.map(r => r.emailAddress);
      }
      return [this.recipient];
    }

    toObject(): IEmailEvent {
      return {
        ...super.toObject(),
        emailId: this.emailId,
        messageId: this.messageId,
        eventType: this.eventType,
        eventTimestamp: this.eventTimestamp,
        receivedAt: this.receivedAt,
        recipient: this.recipient,
        bounce: this.bounce,
        complaint: this.complaint,
        delivery: this.delivery,
        reject: this.reject,
        renderingFailure: this.renderingFailure,
        deliveryDelay: this.deliveryDelay,
        rawPayload: this.rawPayload,
        processed: this.processed,
      };
    }
  };

export const EmailEventEntity = makeEmailEventEntity({ generateId: nanoid });
```

---

### 3. SuppressedRecipient Entity (email-events)

**File**: `src/email-events/entities/suppressed-recipient.entity.ts`

```typescript
import { IEntityBaseProperties } from "@/shared/utils/entities";

export type SuppressionReason = 'BOUNCE' | 'COMPLAINT' | 'MANUAL';

export interface ISuppressedRecipient extends IEntityBaseProperties {
  email: string;                    // Suppressed email address (unique)
  reason: SuppressionReason;        // Why suppressed
  eventId: string | null;           // Reference to EmailEvent that triggered suppression
  suppressedAt: Date;               // When suppressed
  notes: string | null;             // Optional notes (for manual suppressions)
  
  // Optional: Allow un-suppression
  unsuppressedAt: Date | null;
  unsuppressedBy: string | null;    // User ID who removed suppression
}

export interface ISuppressedRecipientEntity extends IEntityMethodBaseProperties<ISuppressedRecipient> {
  email: string;
  reason: SuppressionReason;
  
  isSuppressed(): boolean;
  unsuppress(userId: string): void;
  suppress(): void;
}
```

**Implementation** (following same pattern as EmailEntity):
- Validation: Email format check
- Business logic: Prevent duplicate suppressions
- Lifecycle: Track suppression/unsuppression timestamps

---

### 4. EmailTemplate Entity (email-templates) - Future

**File**: `src/email-templates/entities/interfaces.ts`

```typescript
export interface IEmailTemplate extends IEntityBaseProperties {
  name: string;                     // Unique template name
  subject: string;                  // Subject line (supports variables)
  htmlBody: string;                 // HTML template (supports variables)
  textBody: string;                 // Text template (supports variables)
  variables: string[];              // Required variable names
  stream: EmailStream;              // Default stream for this template
  active: boolean;                  // Is template active?
  version: number;                  // Template version (for A/B testing)
}
```

---

## Use-Case/Service Layer

### 1. EmailService (email-management)

**File**: `src/email-management/use-cases/interfaces.ts`

```typescript
import { IEmail, IEmailEntity } from "../entities/interfaces";

export interface ISendEmailInput {
  to: string;
  cc?: string[];
  bcc?: string[];
  from?: string;                    // Default based on stream
  fromName?: string;                // Default based on stream
  replyTo?: string;
  subject: string;
  htmlBody?: string;
  textBody?: string;
  stream: EmailStream;
  templateId?: string;
  templateVariables?: Record<string, any>;
  headers?: Record<string, string>;
  organizationId?: string;
  userId?: string;
}

export interface ISendEmailResult {
  emailId: string;
  messageId: string;
  sesRequestId: string;
  success: boolean;
  error?: string;
}

export interface IEmailService {
  // Primary operations
  sendEmail(input: ISendEmailInput): Promise<ISendEmailResult>;
  
  // Query operations
  findById(id: string): Promise<IEmailEntity | null>;
  findByMessageId(messageId: string): Promise<IEmailEntity | null>;
  listByOrganization(organizationId: string, pagination: any): Promise<any>;
  listByUser(userId: string, pagination: any): Promise<any>;
  listByStream(stream: EmailStream, pagination: any): Promise<any>;
  
  // Statistics
  getStreamStats(stream: EmailStream, timeRange?: { from: Date; to: Date }): Promise<{
    sent: number;
    failed: number;
    pending: number;
  }>;
}

export interface IEmailRepository {
  insert(email: IEmail): Promise<boolean>;
  update(id: string, data: Partial<IEmail>): Promise<boolean>;
  findById(id: string): Promise<IEmail | null>;
  findByMessageId(messageId: string): Promise<IEmail | null>;
  // ... pagination methods
}
```

**File**: `src/email-management/use-cases/email.service.ts`

```typescript
import { BaseService } from "@/shared/utils/services/service";
import { IEmail, IEmailEntity, EmailEntity } from "../entities";
import { ISendEmailInput, ISendEmailResult, IEmailService, IEmailRepository } from "./interfaces";
import { ISESClient } from "@/apps/integrations/aws-ses/interfaces";

export class EmailService extends BaseService<IEmail, IEmailEntity> implements IEmailService {
  constructor(
    protected readonly serviceRepository: IEmailRepository,
    private readonly sesClient: ISESClient,
  ) {
    super(EmailEntity);
  }

  async sendEmail(input: ISendEmailInput): Promise<ISendEmailResult> {
    // 1. Create email entity
    const entity = new EmailEntity({
      to: input.to,
      cc: input.cc || [],
      bcc: input.bcc || [],
      from: input.from || this.getDefaultFrom(input.stream),
      fromName: input.fromName || this.getDefaultFromName(input.stream),
      replyTo: input.replyTo || null,
      subject: input.subject,
      htmlBody: input.htmlBody || null,
      textBody: input.textBody || null,
      stream: input.stream,
      templateId: input.templateId || null,
      templateVariables: input.templateVariables || null,
      headers: input.headers || null,
      organizationId: input.organizationId || null,
      userId: input.userId || null,
      status: 'pending',
    });

    // 2. Validate
    if (!entity.canSend()) {
      throw new Error('Email validation failed');
    }

    // 3. Save to database (status: pending)
    const saved = await this.serviceRepository.insert(entity.toObject());
    if (!saved) {
      throw new Error('Failed to save email record');
    }

    try {
      // 4. Send via SES
      const sesResult = await this.sesClient.sendEmail({
        from: entity.getFromAddress(),
        to: [entity.to, ...entity.cc],
        bcc: entity.bcc,
        replyTo: entity.replyTo || undefined,
        subject: entity.subject,
        htmlBody: entity.htmlBody || undefined,
        textBody: entity.textBody || undefined,
        configurationSetName: input.stream,
        headers: entity.headers || undefined,
      });

      // 5. Update status to sent
      entity.markAsSent(sesResult.messageId, sesResult.requestId);
      await this.serviceRepository.update(entity.id, entity.toObject());

      return {
        emailId: entity.id,
        messageId: sesResult.messageId,
        sesRequestId: sesResult.requestId,
        success: true,
      };
    } catch (error) {
      // 6. Mark as failed
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      entity.markAsFailed(errorMessage);
      await this.serviceRepository.update(entity.id, entity.toObject());

      return {
        emailId: entity.id,
        messageId: '',
        sesRequestId: '',
        success: false,
        error: errorMessage,
      };
    }
  }

  async findByMessageId(messageId: string): Promise<IEmailEntity | null> {
    const email = await this.serviceRepository.findByMessageId(messageId);
    return email ? new EmailEntity(email) : null;
  }

  private getDefaultFrom(stream: EmailStream): string {
    const streamConfig = {
      txn: 'notify@10x.io',
      work: 'updates@10x.io',
      community: 'digest@10x.io',
      news: 'hello@10x.io',
      insider: 'hi@10x.io',
      apps: 'notify@10x.io',
    };
    return streamConfig[stream];
  }

  private getDefaultFromName(stream: EmailStream): string {
    const streamConfig = {
      txn: '10x Notifications',
      work: '10x Workspace Updates',
      community: '10x Community',
      news: '10x News',
      insider: '10x Insider',
      apps: '10x Apps',
    };
    return streamConfig[stream];
  }

  // ... other methods
}
```

---

### 2. EmailEventService (email-events)

**File**: `src/email-events/use-cases/interfaces.ts`

```typescript
export interface ISNSNotification {
  Type: 'SubscriptionConfirmation' | 'Notification' | 'UnsubscribeConfirmation';
  MessageId: string;
  TopicArn: string;
  Subject?: string;
  Message: string;
  Timestamp: string;
  SignatureVersion: string;
  Signature: string;
  SigningCertURL: string;
  SubscribeURL?: string;
  UnsubscribeURL?: string;
  Token?: string;
}

export interface IEmailEventService {
  // SNS handling
  handleSNSNotification(notification: ISNSNotification): Promise<void>;
  
  // Event operations
  findById(id: string): Promise<IEmailEventEntity | null>;
  findByMessageId(messageId: string): Promise<IEmailEventEntity[]>;
  listByRecipient(email: string, pagination: any): Promise<any>;
  
  // Statistics
  getDeliverabilityStats(timeRange?: { from: Date; to: Date }): Promise<{
    delivered: number;
    bounced: number;
    complained: number;
    rejected: number;
  }>;
}
```

**File**: `src/email-events/use-cases/email-event.service.ts`

```typescript
import { BaseService } from "@/shared/utils/services/service";
import { IEmailEvent, IEmailEventEntity, EmailEventEntity } from "../entities";
import { ISNSNotification, IEmailEventService } from "./interfaces";
import { ISuppressionService } from "./suppression-interfaces";

export class EmailEventService extends BaseService<IEmailEvent, IEmailEventEntity> implements IEmailEventService {
  constructor(
    protected readonly serviceRepository: IEmailEventRepository,
    private readonly suppressionService: ISuppressionService,
  ) {
    super(EmailEventEntity);
  }

  async handleSNSNotification(notification: ISNSNotification): Promise<void> {
    // 1. Handle subscription confirmation
    if (notification.Type === 'SubscriptionConfirmation') {
      await this.confirmSubscription(notification.SubscribeURL!);
      return;
    }

    // 2. Parse SES event from message
    if (notification.Type === 'Notification') {
      const sesEvent = JSON.parse(notification.Message);
      
      // 3. Create event entity
      const entity = this.parseSESEvent(sesEvent);
      
      // 4. Save event
      await this.serviceRepository.insert(entity.toObject());
      
      // 5. Process suppression if needed
      if (entity.shouldSuppress()) {
        const recipients = entity.getAffectedRecipients();
        for (const recipient of recipients) {
          await this.suppressionService.suppress({
            email: recipient,
            reason: entity.isBounce() ? 'BOUNCE' : 'COMPLAINT',
            eventId: entity.id,
          });
        }
        entity.markAsProcessed();
        await this.serviceRepository.update(entity.id, entity.toObject());
      }
    }
  }

  private async confirmSubscription(subscribeURL: string): Promise<void> {
    // Fetch the SubscribeURL to confirm subscription
    const response = await fetch(subscribeURL);
    if (!response.ok) {
      throw new Error('Failed to confirm SNS subscription');
    }
  }

  private parseSESEvent(sesEvent: any): EmailEventEntity {
    const eventType = sesEvent.eventType;
    const mail = sesEvent.mail;
    
    return new EmailEventEntity({
      messageId: mail.messageId,
      eventType: eventType,
      eventTimestamp: new Date(mail.timestamp),
      receivedAt: new Date(),
      recipient: mail.destination[0], // Primary recipient
      bounce: eventType === 'Bounce' ? sesEvent.bounce : null,
      complaint: eventType === 'Complaint' ? sesEvent.complaint : null,
      delivery: eventType === 'Delivery' ? sesEvent.delivery : null,
      reject: eventType === 'Reject' ? sesEvent.reject : null,
      renderingFailure: eventType === 'Rendering Failure' ? sesEvent.failure : null,
      deliveryDelay: eventType === 'DeliveryDelay' ? sesEvent.deliveryDelay : null,
      rawPayload: sesEvent,
      processed: false,
    });
  }
}
```

---

### 3. SuppressionService (email-events)

**File**: `src/email-events/use-cases/suppression.service.ts`

```typescript
export class SuppressionService {
  constructor(
    private readonly repository: ISuppressionRepository,
  ) {}

  async suppress(input: { email: string; reason: SuppressionReason; eventId?: string }): Promise<void> {
    // Check if already suppressed
    const existing = await this.repository.findByEmail(input.email);
    if (existing && !existing.unsuppressedAt) {
      return; // Already suppressed
    }

    const entity = new SuppressedRecipientEntity({
      email: input.email,
      reason: input.reason,
      eventId: input.eventId || null,
      suppressedAt: new Date(),
    });

    await this.repository.insert(entity.toObject());
  }

  async isSuppressed(email: string): Promise<boolean> {
    const suppressed = await this.repository.findByEmail(email);
    return suppressed ? suppressed.isSuppressed() : false;
  }

  async unsuppress(email: string, userId: string): Promise<void> {
    const entity = await this.repository.findByEmail(email);
    if (!entity) return;

    entity.unsuppress(userId);
    await this.repository.update(entity.id, entity.toObject());
  }
}
```

---

## Repository Layer

### Database Schema

**File**: `src/apps/database/schemas/email.schema.ts`

```typescript
import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const emailsTable = sqliteTable('emails', {
  // Base entity fields
  id: text('id').primaryKey(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  _v: integer('version').notNull().default(0),
  
  // Recipients
  to: text('to').notNull(),
  cc: text('cc', { mode: 'json' }).$type<string[]>().default([]),
  bcc: text('bcc', { mode: 'json' }).$type<string[]>().default([]),
  
  // Sender
  from: text('from').notNull(),
  fromName: text('from_name').notNull(),
  replyTo: text('reply_to'),
  
  // Content
  subject: text('subject').notNull(),
  htmlBody: text('html_body'),
  textBody: text('text_body'),
  
  // Stream
  stream: text('stream').notNull(), // 'txn' | 'work' | 'community' | 'news' | 'insider' | 'apps'
  
  // Template
  templateId: text('template_id'),
  templateVariables: text('template_variables', { mode: 'json' }).$type<Record<string, any>>(),
  
  // SES metadata
  messageId: text('message_id'),
  sesRequestId: text('ses_request_id'),
  
  // Status
  status: text('status').notNull(), // 'pending' | 'sent' | 'failed'
  sentAt: integer('sent_at', { mode: 'timestamp' }),
  failureReason: text('failure_reason'),
  
  // Headers
  headers: text('headers', { mode: 'json' }).$type<Record<string, string>>(),
  
  // Attachments
  attachments: text('attachments', { mode: 'json' }).$type<string[]>().default([]),
  
  // Audit
  organizationId: text('organization_id'),
  userId: text('user_id'),
});

// Indexes
export const emailsIndexes = {
  messageIdIdx: 'idx_emails_message_id',
  statusIdx: 'idx_emails_status',
  streamIdx: 'idx_emails_stream',
  organizationIdIdx: 'idx_emails_organization_id',
  userIdIdx: 'idx_emails_user_id',
  sentAtIdx: 'idx_emails_sent_at',
};
```

**File**: `src/apps/database/schemas/email-event.schema.ts`

```typescript
export const emailEventsTable = sqliteTable('email_events', {
  // Base entity fields
  id: text('id').primaryKey(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  _v: integer('version').notNull().default(0),
  
  // References
  emailId: text('email_id'),
  messageId: text('message_id').notNull(),
  
  // Event data
  eventType: text('event_type').notNull(), // 'Delivery' | 'Bounce' | 'Complaint' | ...
  eventTimestamp: integer('event_timestamp', { mode: 'timestamp' }).notNull(),
  receivedAt: integer('received_at', { mode: 'timestamp' }).notNull(),
  recipient: text('recipient').notNull(),
  
  // Event-specific payloads (JSON)
  bounce: text('bounce', { mode: 'json' }),
  complaint: text('complaint', { mode: 'json' }),
  delivery: text('delivery', { mode: 'json' }),
  reject: text('reject', { mode: 'json' }),
  renderingFailure: text('rendering_failure', { mode: 'json' }),
  deliveryDelay: text('delivery_delay', { mode: 'json' }),
  
  // Raw payload
  rawPayload: text('raw_payload', { mode: 'json' }),
  
  // Processing
  processed: integer('processed', { mode: 'boolean' }).notNull().default(false),
});

export const emailEventsIndexes = {
  messageIdIdx: 'idx_email_events_message_id',
  recipientIdx: 'idx_email_events_recipient',
  eventTypeIdx: 'idx_email_events_event_type',
  eventTimestampIdx: 'idx_email_events_event_timestamp',
  processedIdx: 'idx_email_events_processed',
};
```

**File**: `src/apps/database/schemas/suppressed-recipient.schema.ts`

```typescript
export const suppressedRecipientsTable = sqliteTable('suppressed_recipients', {
  // Base entity fields
  id: text('id').primaryKey(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  _v: integer('version').notNull().default(0),
  
  // Suppression data
  email: text('email').notNull().unique(),
  reason: text('reason').notNull(), // 'BOUNCE' | 'COMPLAINT' | 'MANUAL'
  eventId: text('event_id'),
  suppressedAt: integer('suppressed_at', { mode: 'timestamp' }).notNull(),
  notes: text('notes'),
  
  // Unsuppression
  unsuppressedAt: integer('unsuppressed_at', { mode: 'timestamp' }),
  unsuppressedBy: text('unsuppressed_by'),
});

export const suppressedRecipientsIndexes = {
  emailIdx: 'idx_suppressed_recipients_email',
  reasonIdx: 'idx_suppressed_recipients_reason',
};
```

---

### Migration Files

**File**: `migrations/0001_create_emails_table.sql`

```sql
CREATE TABLE emails (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 0,
  
  to TEXT NOT NULL,
  cc TEXT DEFAULT '[]',
  bcc TEXT DEFAULT '[]',
  
  from_address TEXT NOT NULL,
  from_name TEXT NOT NULL,
  reply_to TEXT,
  
  subject TEXT NOT NULL,
  html_body TEXT,
  text_body TEXT,
  
  stream TEXT NOT NULL,
  
  template_id TEXT,
  template_variables TEXT,
  
  message_id TEXT,
  ses_request_id TEXT,
  
  status TEXT NOT NULL,
  sent_at INTEGER,
  failure_reason TEXT,
  
  headers TEXT,
  attachments TEXT DEFAULT '[]',
  
  organization_id TEXT,
  user_id TEXT
);

CREATE INDEX idx_emails_message_id ON emails(message_id);
CREATE INDEX idx_emails_status ON emails(status);
CREATE INDEX idx_emails_stream ON emails(stream);
CREATE INDEX idx_emails_organization_id ON emails(organization_id);
CREATE INDEX idx_emails_user_id ON emails(user_id);
CREATE INDEX idx_emails_sent_at ON emails(sent_at);
```

**File**: `migrations/0002_create_email_events_table.sql`

```sql
CREATE TABLE email_events (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 0,
  
  email_id TEXT,
  message_id TEXT NOT NULL,
  
  event_type TEXT NOT NULL,
  event_timestamp INTEGER NOT NULL,
  received_at INTEGER NOT NULL,
  recipient TEXT NOT NULL,
  
  bounce TEXT,
  complaint TEXT,
  delivery TEXT,
  reject TEXT,
  rendering_failure TEXT,
  delivery_delay TEXT,
  
  raw_payload TEXT,
  
  processed INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_email_events_message_id ON email_events(message_id);
CREATE INDEX idx_email_events_recipient ON email_events(recipient);
CREATE INDEX idx_email_events_event_type ON email_events(event_type);
CREATE INDEX idx_email_events_event_timestamp ON email_events(event_timestamp);
CREATE INDEX idx_email_events_processed ON email_events(processed);
```

**File**: `migrations/0003_create_suppressed_recipients_table.sql`

```sql
CREATE TABLE suppressed_recipients (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 0,
  
  email TEXT NOT NULL UNIQUE,
  reason TEXT NOT NULL,
  event_id TEXT,
  suppressed_at INTEGER NOT NULL,
  notes TEXT,
  
  unsuppressed_at INTEGER,
  unsuppressed_by TEXT
);

CREATE UNIQUE INDEX idx_suppressed_recipients_email ON suppressed_recipients(email);
CREATE INDEX idx_suppressed_recipients_reason ON suppressed_recipients(reason);
```

---

### Repository Implementations

**File**: `src/apps/database/repositories/email.repository.ts`

```typescript
import { BaseRepositoryService } from "@/shared/utils/repository/service.repository";
import { IEmail } from "@/email-management/entities/interfaces";
import { DB } from "@/apps/database";
import { emailsTable } from "../schemas/email.schema";
import { eq } from "drizzle-orm";

export class EmailRepository extends BaseRepositoryService<IEmail> {
  constructor(db: DB) {
    super(db, emailsTable);
  }

  async findByMessageId(messageId: string): Promise<IEmail | null> {
    const result = await this.db
      .select()
      .from(emailsTable)
      .where(eq(emailsTable.messageId, messageId))
      .limit(1);
    
    return result.length > 0 ? this.mapResult(result[0]) : null;
  }

  async findByStream(stream: string, limit: number = 50): Promise<IEmail[]> {
    const result = await this.db
      .select()
      .from(emailsTable)
      .where(eq(emailsTable.stream, stream))
      .limit(limit);
    
    return result.map(this.mapResult);
  }

  // Add relay pagination methods following shared/utils/pagination pattern
}
```

**File**: `src/apps/database/repositories/email-event.repository.ts`

```typescript
import { BaseRepositoryService } from "@/shared/utils/repository/service.repository";
import { IEmailEvent } from "@/email-events/entities/interfaces";
import { DB } from "@/apps/database";
import { emailEventsTable } from "../schemas/email-event.schema";
import { eq } from "drizzle-orm";

export class EmailEventRepository extends BaseRepositoryService<IEmailEvent> {
  constructor(db: DB) {
    super(db, emailEventsTable);
  }

  async findByMessageId(messageId: string): Promise<IEmailEvent[]> {
    const result = await this.db
      .select()
      .from(emailEventsTable)
      .where(eq(emailEventsTable.messageId, messageId));
    
    return result.map(this.mapResult);
  }

  async findByRecipient(recipient: string, limit: number = 50): Promise<IEmailEvent[]> {
    const result = await this.db
      .select()
      .from(emailEventsTable)
      .where(eq(emailEventsTable.recipient, recipient))
      .limit(limit);
    
    return result.map(this.mapResult);
  }
}
```

**File**: `src/apps/database/repositories/suppression.repository.ts`

```typescript
import { BaseRepositoryService } from "@/shared/utils/repository/service.repository";
import { ISuppressedRecipient } from "@/email-events/entities/interfaces";
import { DB } from "@/apps/database";
import { suppressedRecipientsTable } from "../schemas/suppressed-recipient.schema";
import { eq, isNull } from "drizzle-orm";

export class SuppressionRepository extends BaseRepositoryService<ISuppressedRecipient> {
  constructor(db: DB) {
    super(db, suppressedRecipientsTable);
  }

  async findByEmail(email: string): Promise<ISuppressedRecipient | null> {
    const result = await this.db
      .select()
      .from(suppressedRecipientsTable)
      .where(eq(suppressedRecipientsTable.email, email))
      .limit(1);
    
    return result.length > 0 ? this.mapResult(result[0]) : null;
  }

  async findActiveSuppressed(): Promise<ISuppressedRecipient[]> {
    const result = await this.db
      .select()
      .from(suppressedRecipientsTable)
      .where(isNull(suppressedRecipientsTable.unsuppressedAt));
    
    return result.map(this.mapResult);
  }
}
```

---

## Integration Layer

### AWS SES Client

**File**: `src/apps/integrations/aws-ses/interfaces.ts`

```typescript
export interface ISESClientConfig {
  region: string;              // 'us-east-1'
  accessKeyId: string;
  secretAccessKey: string;
}

export interface ISendEmailRequest {
  from: string;                // 'Display Name <email@domain.com>'
  to: string[];                // Recipients
  bcc?: string[];              // BCC recipients
  replyTo?: string;
  subject: string;
  htmlBody?: string;
  textBody?: string;
  configurationSetName: string; // SES Configuration Set (stream)
  headers?: Record<string, string>;
}

export interface ISendEmailResponse {
  messageId: string;           // SES MessageId
  requestId: string;           // SES Request ID
}

export interface ISESClient {
  sendEmail(request: ISendEmailRequest): Promise<ISendEmailResponse>;
  sendRawEmail(rawMessage: string, configurationSetName: string): Promise<ISendEmailResponse>;
}
```

**File**: `src/apps/integrations/aws-ses/ses-client.ts`

```typescript
import { AwsClient } from 'aws4fetch';
import { ISESClient, ISESClientConfig, ISendEmailRequest, ISendEmailResponse } from './interfaces';

export class SESClient implements ISESClient {
  private awsClient: AwsClient;
  private apiEndpoint: string;

  constructor(config: ISESClientConfig) {
    this.awsClient = new AwsClient({
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
      region: config.region,
    });
    this.apiEndpoint = `https://email.${config.region}.amazonaws.com`;
  }

  async sendEmail(request: ISendEmailRequest): Promise<ISendEmailResponse> {
    const body = {
      Content: {
        Simple: {
          Subject: { Data: request.subject },
          Body: {
            ...(request.htmlBody && { Html: { Data: request.htmlBody } }),
            ...(request.textBody && { Text: { Data: request.textBody } }),
          },
        },
      },
      Destination: {
        ToAddresses: request.to,
        ...(request.bcc && { BccAddresses: request.bcc }),
      },
      FromEmailAddress: request.from,
      ...(request.replyTo && { ReplyToAddresses: [request.replyTo] }),
      ConfigurationSetName: request.configurationSetName,
      ...(request.headers && {
        EmailTags: Object.entries(request.headers).map(([Name, Value]) => ({ Name, Value })),
      }),
    };

    const response = await this.awsClient.fetch(`${this.apiEndpoint}/v2/email/outbound-emails`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`SES API error: ${response.status} - ${errorBody}`);
    }

    const result = await response.json();
    
    return {
      messageId: result.MessageId,
      requestId: response.headers.get('x-amzn-RequestId') || '',
    };
  }

  async sendRawEmail(rawMessage: string, configurationSetName: string): Promise<ISendEmailResponse> {
    // Implement raw email sending (MIME format)
    // Used for advanced cases (attachments, custom headers)
    throw new Error('Not implemented');
  }
}
```

---

## API Layer

### tRPC Routes

**File**: `src/email-management/routes/email.tRPC-route.ts`

```typescript
import { router, protectedProcedure } from '@/apps/integrations/trpc/trpc';
import { z } from 'zod';
import { sendEmailSchema } from '../validations/email.validation';

export const emailRouter = router({
  send: protectedProcedure
    .input(sendEmailSchema)
    .mutation(async ({ input, ctx }) => {
      const service = ctx.serviceFactory.makeEmailService();
      return await service.sendEmail(input);
    }),

  findById: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ input, ctx }) => {
      const service = ctx.serviceFactory.makeEmailService();
      return await service.findById(input.id);
    }),

  listByOrganization: protectedProcedure
    .input(z.object({
      organizationId: z.string(),
      first: z.number().optional(),
      after: z.string().optional(),
    }))
    .query(async ({ input, ctx }) => {
      const service = ctx.serviceFactory.makeEmailService();
      return await service.listByOrganization(input.organizationId, {
        first: input.first,
        after: input.after,
      });
    }),

  getStreamStats: protectedProcedure
    .input(z.object({
      stream: z.enum(['txn', 'work', 'community', 'news', 'insider', 'apps']),
      from: z.date().optional(),
      to: z.date().optional(),
    }))
    .query(async ({ input, ctx }) => {
      const service = ctx.serviceFactory.makeEmailService();
      return await service.getStreamStats(input.stream, {
        from: input.from,
        to: input.to,
      });
    }),
});
```

**File**: `src/email-events/routes/email-event.tRPC-route.ts`

```typescript
import { router, protectedProcedure } from '@/apps/integrations/trpc/trpc';
import { z } from 'zod';

export const emailEventRouter = router({
  findByMessageId: protectedProcedure
    .input(z.object({ messageId: z.string() }))
    .query(async ({ input, ctx }) => {
      const service = ctx.serviceFactory.makeEmailEventService();
      return await service.findByMessageId(input.messageId);
    }),

  listByRecipient: protectedProcedure
    .input(z.object({
      email: z.string().email(),
      first: z.number().optional(),
      after: z.string().optional(),
    }))
    .query(async ({ input, ctx }) => {
      const service = ctx.serviceFactory.makeEmailEventService();
      return await service.listByRecipient(input.email, {
        first: input.first,
        after: input.after,
      });
    }),

  getDeliverabilityStats: protectedProcedure
    .input(z.object({
      from: z.date().optional(),
      to: z.date().optional(),
    }))
    .query(async ({ input, ctx }) => {
      const service = ctx.serviceFactory.makeEmailEventService();
      return await service.getDeliverabilityStats({
        from: input.from,
        to: input.to,
      });
    }),
});
```

---

### REST Routes (SNS Webhook)

**File**: `src/email-events/routes/sns-webhook.routes.ts`

```typescript
import { Hono } from 'hono';
import type { AppEnv } from '@/shared/interfaces/general';

const snsRouter = new Hono<AppEnv>();

snsRouter.post('/ses/events', async (c) => {
  try {
    const body = await c.req.json();
    
    // Validate SNS signature (important for security)
    // TODO: Implement SNS signature validation
    
    const service = c.get('serviceFactory').makeEmailEventService();
    await service.handleSNSNotification(body);
    
    return c.json({ success: true });
  } catch (error) {
    console.error('SNS webhook error:', error);
    return c.json({ error: 'Failed to process SNS notification' }, 500);
  }
});

export default snsRouter;
```

**File**: `src/rest-router.ts` (update)

```typescript
import { Hono } from 'hono';
import snsRouter from '@/email-events/routes/sns-webhook.routes';

const restRouter = new Hono();

restRouter.route('/', snsRouter);

export default restRouter;
```

---

### Test Endpoint

**File**: `src/email-management/routes/test.routes.ts`

```typescript
import { Hono } from 'hono';
import type { AppEnv } from '@/shared/interfaces/general';

const testRouter = new Hono<AppEnv>();

testRouter.get('/email-test', async (c) => {
  const service = c.get('serviceFactory').makeEmailService();
  
  // Test with AWS SES simulator addresses
  const result = await service.sendEmail({
    to: 'success@simulator.amazonses.com',
    subject: 'Test Email from 10x.io',
    textBody: 'This is a test email sent via AWS SES.',
    stream: 'txn',
  });
  
  return c.json(result);
});

export default testRouter;
```

---

## Dependency Injection

### ServiceFactory Updates

**File**: `src/apps/factories/service.factory.ts`

```typescript
import { Context } from "hono";
import { createDB, DB } from "@/apps/database";

// Email-Management
import { EmailService } from "@/email-management/use-cases/email.service";
import { EmailRepository } from "@/apps/database/repositories/email.repository";

// Email-Events
import { EmailEventService } from "@/email-events/use-cases/email-event.service";
import { EmailEventRepository } from "@/apps/database/repositories/email-event.repository";
import { SuppressionService } from "@/email-events/use-cases/suppression.service";
import { SuppressionRepository } from "@/apps/database/repositories/suppression.repository";

// AWS SES
import { SESClient } from "@/apps/integrations/aws-ses/ses-client";
import { ISESClient } from "@/apps/integrations/aws-ses/interfaces";

export class ServiceFactory {
  private db: DB;
  private sesClient: ISESClient;
  
  private _emailService: EmailService | null = null;
  private _emailEventService: EmailEventService | null = null;
  private _suppressionService: SuppressionService | null = null;

  constructor(c: Context) {
    this.db = createDB(c.env.DB);
    
    // Initialize SES client with environment variables
    this.sesClient = new SESClient({
      region: c.env.AWS_REGION,
      accessKeyId: c.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: c.env.AWS_SECRET_ACCESS_KEY,
    });
  }

  makeEmailService(): EmailService {
    if (!this._emailService) {
      const repository = new EmailRepository(this.db);
      this._emailService = new EmailService(repository, this.sesClient);
    }
    return this._emailService;
  }

  makeEmailEventService(): EmailEventService {
    if (!this._emailEventService) {
      const repository = new EmailEventRepository(this.db);
      const suppressionService = this.makeSuppressionService();
      this._emailEventService = new EmailEventService(repository, suppressionService);
    }
    return this._emailEventService;
  }

  makeSuppressionService(): SuppressionService {
    if (!this._suppressionService) {
      const repository = new SuppressionRepository(this.db);
      this._suppressionService = new SuppressionService(repository);
    }
    return this._suppressionService;
  }
}
```

---

### Root tRPC Router

**File**: `src/trpc-router.ts`

```typescript
import { router } from '@/apps/integrations/trpc/trpc';
import { emailRouter } from '@/email-management/routes/email.tRPC-route';
import { emailEventRouter } from '@/email-events/routes/email-event.tRPC-route';

export const appRouter = router({
  email: emailRouter,
  emailEvent: emailEventRouter,
});

export type AppRouter = typeof appRouter;
```

---

## Validations

### Email Validation

**File**: `src/email-management/validations/email.validation.ts`

```typescript
import { z } from 'zod';

export const emailStreamSchema = z.enum(['txn', 'work', 'community', 'news', 'insider', 'apps']);

export const sendEmailSchema = z.object({
  to: z.string().email(),
  cc: z.array(z.string().email()).optional(),
  bcc: z.array(z.string().email()).optional(),
  from: z.string().email().optional(),
  fromName: z.string().optional(),
  replyTo: z.string().email().optional(),
  subject: z.string().min(1).max(500),
  htmlBody: z.string().optional(),
  textBody: z.string().optional(),
  stream: emailStreamSchema,
  templateId: z.string().optional(),
  templateVariables: z.record(z.any()).optional(),
  headers: z.record(z.string()).optional(),
  organizationId: z.string().optional(),
  userId: z.string().optional(),
}).refine(data => data.htmlBody || data.textBody, {
  message: 'At least one of htmlBody or textBody must be provided',
});
```

---

## Shared Enums

**File**: `src/shared/enums/email-stream.enum.ts`

```typescript
export enum EmailStream {
  TXN = 'txn',
  WORK = 'work',
  COMMUNITY = 'community',
  NEWS = 'news',
  INSIDER = 'insider',
  APPS = 'apps',
}

export const EMAIL_STREAM_CONFIG = {
  [EmailStream.TXN]: {
    from: 'notify@10x.io',
    fromName: '10x Notifications',
    description: 'Transactional emails (account, receipts, auth codes)',
  },
  [EmailStream.WORK]: {
    from: 'updates@10x.io',
    fromName: '10x Workspace Updates',
    description: 'Workspace activity notifications',
  },
  [EmailStream.COMMUNITY]: {
    from: 'digest@10x.io',
    fromName: '10x Community',
    description: 'Digests, replies, mentions',
  },
  [EmailStream.NEWS]: {
    from: 'hello@10x.io',
    fromName: '10x News',
    description: 'Newsletter/editorial content',
  },
  [EmailStream.INSIDER]: {
    from: 'hi@10x.io',
    fromName: '10x Insider',
    description: 'Promotional emails',
  },
  [EmailStream.APPS]: {
    from: 'notify@10x.io',
    fromName: '10x Apps',
    description: 'Application-specific notifications',
  },
};
```

---

## Implementation Sequence

### Phase 1: Foundation (Week 1)

**Files to Create**:

1. **Shared Enums**:
   - `src/shared/enums/email-stream.enum.ts`
   - `src/shared/enums/ses-event-type.enum.ts`

2. **Email-Management Domain**:
   - `src/email-management/entities/interfaces.ts`
   - `src/email-management/entities/email.entity.ts`
   - `src/email-management/entities/index.ts`

3. **Database Schema**:
   - `src/apps/database/schemas/email.schema.ts`
   - `migrations/0001_create_emails_table.sql`

4. **Repository**:
   - `src/apps/database/repositories/email.repository.ts`

5. **Validations**:
   - `src/email-management/validations/email.validation.ts`

**Actions**:
- Create domain structure
- Implement Email entity with business logic
- Generate and run migration
- Test entity validation logic

---

### Phase 2: AWS SES Integration (Week 1-2)

**Files to Create**:

1. **SES Client**:
   - `src/apps/integrations/aws-ses/interfaces.ts`
   - `src/apps/integrations/aws-ses/ses-client.ts`
   - `src/apps/integrations/aws-ses/index.ts`

2. **Email Service**:
   - `src/email-management/use-cases/interfaces.ts`
   - `src/email-management/use-cases/email.service.ts`
   - `src/email-management/use-cases/index.ts`

**Actions**:
- Implement SES client with SigV4 signing
- Test email sending with AWS simulator
- Add environment variables (AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY)
- Test all six configuration sets

---

### Phase 3: Email API (Week 2)

**Files to Create**:

1. **tRPC Routes**:
   - `src/email-management/routes/email.tRPC-route.ts`

2. **Test Route**:
   - `src/email-management/routes/test.routes.ts`

3. **ServiceFactory**:
   - Update `src/apps/factories/service.factory.ts`

4. **Root Router**:
   - Update `src/trpc-router.ts`

**Actions**:
- Implement tRPC routes
- Add to ServiceFactory
- Test email sending via API
- Deploy to dev environment

---

### Phase 4: Event Handling (Week 3)

**Files to Create**:

1. **Email-Events Domain Entities**:
   - `src/email-events/entities/interfaces.ts`
   - `src/email-events/entities/email-event.entity.ts`
   - `src/email-events/entities/suppressed-recipient.entity.ts`
   - `src/email-events/entities/index.ts`

2. **Database Schemas**:
   - `src/apps/database/schemas/email-event.schema.ts`
   - `src/apps/database/schemas/suppressed-recipient.schema.ts`
   - `migrations/0002_create_email_events_table.sql`
   - `migrations/0003_create_suppressed_recipients_table.sql`

3. **Repositories**:
   - `src/apps/database/repositories/email-event.repository.ts`
   - `src/apps/database/repositories/suppression.repository.ts`

**Actions**:
- Create event entities
- Generate and run migrations
- Test entity logic

---

### Phase 5: Event Processing (Week 3-4)

**Files to Create**:

1. **Event Services**:
   - `src/email-events/use-cases/interfaces.ts`
   - `src/email-events/use-cases/email-event.service.ts`
   - `src/email-events/use-cases/suppression.service.ts`
   - `src/email-events/use-cases/index.ts`

2. **SNS Webhook**:
   - `src/email-events/routes/sns-webhook.routes.ts`
   - `src/email-events/validations/sns-notification.validation.ts`

3. **tRPC Routes**:
   - `src/email-events/routes/email-event.tRPC-route.ts`

**Actions**:
- Implement event processing service
- Implement suppression service
- Create SNS webhook endpoint
- Test with SNS subscription confirmation
- Test event ingestion

---

### Phase 6: AWS Configuration (Week 4)

**AWS Actions**:

1. **SNS Setup**:
   - Create SNS topic `ses-events-prod`
   - Create HTTPS subscription to `https://api.10x.io/ses/events`
   - Confirm subscription (test webhook)

2. **SES Configuration Sets**:
   - Add event destination to all six configuration sets
   - Enable events: Delivery, Bounce, Complaint, Reject, RenderingFailure, DeliveryDelay

3. **Testing**:
   - Send test emails to simulator addresses
   - Verify events received in D1
   - Check suppression list updates

---

### Phase 7: Templates (Future - Week 5+)

**Files to Create**:

1. **Email-Templates Domain**:
   - `src/email-templates/entities/interfaces.ts`
   - `src/email-templates/entities/email-template.entity.ts`
   - `src/email-templates/use-cases/email-template.service.ts`
   - `src/email-templates/routes/email-template.tRPC-route.ts`

2. **Database**:
   - `src/apps/database/schemas/email-template.schema.ts`
   - `migrations/0004_create_email_templates_table.sql`

**Actions**:
- Implement template CRUD
- Add variable substitution
- Integrate with EmailService

---

## Testing Strategy

### Unit Tests

**Entity Tests**:
```typescript
// email.entity.test.ts
describe('EmailEntity', () => {
  it('should validate recipients correctly', () => {
    const email = new EmailEntity({ to: 'invalid-email' });
    expect(email.validateRecipients()).toBe(false);
  });

  it('should require content', () => {
    const email = new EmailEntity({ to: 'test@example.com', subject: 'Test' });
    expect(email.validateContent()).toBe(false);
  });

  it('should transition status correctly', () => {
    const email = new EmailEntity({ 
      to: 'test@example.com', 
      subject: 'Test',
      textBody: 'Test body',
    });
    expect(email.status).toBe('pending');
    
    email.markAsSent('msg-123', 'req-456');
    expect(email.status).toBe('sent');
    expect(email.messageId).toBe('msg-123');
  });
});
```

**Service Tests**:
```typescript
// email.service.test.ts
describe('EmailService', () => {
  it('should send email successfully', async () => {
    const mockRepo = { insert: vi.fn(), update: vi.fn() };
    const mockSES = { sendEmail: vi.fn(() => ({ messageId: 'msg-123', requestId: 'req-456' })) };
    const service = new EmailService(mockRepo, mockSES);

    const result = await service.sendEmail({
      to: 'test@example.com',
      subject: 'Test',
      textBody: 'Body',
      stream: 'txn',
    });

    expect(result.success).toBe(true);
    expect(mockRepo.insert).toHaveBeenCalled();
    expect(mockSES.sendEmail).toHaveBeenCalled();
  });
});
```

---

### Integration Tests

**Email Sending Flow**:
```typescript
// email-integration.test.ts
describe('Email Sending Integration', () => {
  it('should send email and store record', async () => {
    const result = await emailService.sendEmail({
      to: 'success@simulator.amazonses.com',
      subject: 'Integration Test',
      textBody: 'Test body',
      stream: 'txn',
    });

    expect(result.success).toBe(true);
    
    const stored = await emailRepository.findById(result.emailId);
    expect(stored).toBeTruthy();
    expect(stored.status).toBe('sent');
  });
});
```

**Event Processing Flow**:
```typescript
// event-processing-integration.test.ts
describe('Event Processing Integration', () => {
  it('should process bounce event and suppress recipient', async () => {
    const snsPayload = createMockBounceEvent('test@example.com');
    
    await emailEventService.handleSNSNotification(snsPayload);
    
    const suppressed = await suppressionService.isSuppressed('test@example.com');
    expect(suppressed).toBe(true);
  });
});
```

---

## Clean Architecture Compliance

### Dependency Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                     API Layer (Outer)                        │
│  ┌────────────────┐              ┌─────────────────┐        │
│  │  tRPC Routes   │              │  REST Webhook   │        │
│  │  (send, query) │              │  (/ses/events)  │        │
│  └────────┬───────┘              └────────┬────────┘        │
│           │                               │                  │
└───────────┼───────────────────────────────┼──────────────────┘
            │                               │
            ▼                               ▼
┌─────────────────────────────────────────────────────────────┐
│                   Use-Case Layer (Services)                  │
│  ┌──────────────────┐         ┌──────────────────┐         │
│  │  EmailService    │         │  EmailEventSvc   │         │
│  │  - sendEmail()   │         │  - handleSNS()   │         │
│  │  - findById()    │         │  - suppress()    │         │
│  └────────┬─────────┘         └────────┬─────────┘         │
│           │                            │                     │
└───────────┼────────────────────────────┼─────────────────────┘
            │                            │
            ▼                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    Entity Layer (Business Logic)             │
│  ┌───────────────┐         ┌──────────────────┐            │
│  │  EmailEntity  │         │  EmailEventEntity│            │
│  │  - validate() │         │  - shouldSuppress()           │
│  │  - markAsSent │         │  - isHardBounce()│            │
│  └───────────────┘         └──────────────────┘            │
└─────────────────────────────────────────────────────────────┘
            │                            │
            ▼                            ▼
┌─────────────────────────────────────────────────────────────┐
│                   Repository Layer (Data Access)             │
│  ┌──────────────────┐         ┌──────────────────┐         │
│  │  EmailRepository │         │  EventRepository │         │
│  │  - insert()      │         │  - insert()      │         │
│  │  - findById()    │         │  - findByMsg()   │         │
│  └────────┬─────────┘         └────────┬─────────┘         │
└───────────┼────────────────────────────┼─────────────────────┘
            │                            │
            ▼                            ▼
┌─────────────────────────────────────────────────────────────┐
│                   Infrastructure Layer                       │
│  ┌───────────────┐         ┌──────────────────┐            │
│  │  D1 Database  │         │  AWS SES Client  │            │
│  │  (SQLite)     │         │  (SigV4)         │            │
│  └───────────────┘         └──────────────────┘            │
└─────────────────────────────────────────────────────────────┘
```

---

### SOLID Principles Applied

**Single Responsibility Principle**:
- `Email entity` - Email business rules only
- `EmailService` - Email sending orchestration only
- `EmailEventService` - Event processing only
- `SuppressionService` - Suppression logic only

**Open/Closed Principle**:
- Add new domains (templates, analytics) without modifying existing code
- Extend event processing without changing core event entity

**Liskov Substitution Principle**:
- All entities extend `BaseEntity` consistently
- All repositories extend `BaseRepositoryService` consistently

**Interface Segregation Principle**:
- `ISESClient` - focused SES interface
- `IEmailService` - focused email service interface
- `IEmailEventService` - focused event service interface

**Dependency Inversion Principle**:
- `EmailService` depends on `ISESClient` interface, not concrete implementation
- `EmailService` depends on `IEmailRepository` interface
- `ServiceFactory` handles dependency injection

---

## Important Implementation Notes

### 1. SNS Signature Validation
**CRITICAL**: Implement SNS signature validation in webhook endpoint to prevent spoofed events.

**File**: `src/email-events/routes/sns-webhook.routes.ts`

```typescript
async function validateSNSSignature(notification: ISNSNotification): Promise<boolean> {
  // 1. Fetch signing certificate from SigningCertURL
  // 2. Extract signature from notification
  // 3. Verify signature matches message content
  // Reference: https://docs.aws.amazon.com/sns/latest/dg/sns-verify-signature-of-message.html
  
  // TODO: Implement before production deployment
  return true; // Temporary - MUST implement
}
```

---

### 2. Environment Variables

**Required in `wrangler.jsonc`**:

```json
{
  "vars": {
    "AWS_REGION": "us-east-1"
  }
}
```

**Required Secrets** (via `wrangler secret put`):
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`

**Production vs Dev**:
- Use separate IAM users (`ses-sender-prod`, `ses-sender-dev`)
- Use separate secrets per environment

---

### 3. Error Handling

**SES Errors**:
- Throttling (429) - Implement exponential backoff
- Invalid email (400) - Mark as failed, log reason
- Service unavailable (503) - Retry with backoff

**Database Errors**:
- Transaction failures - Retry insert/update
- Constraint violations - Handle gracefully

**Event Processing Errors**:
- Malformed SNS payload - Log and skip
- Database write failure - Retry with exponential backoff
- Suppression failures - Log but don't block event processing

---

### 4. Performance Considerations

**Indexes**:
- CRITICAL: Index on `messageId` in both `emails` and `email_events` tables
- Index on `recipient` in `email_events` for suppression checks
- Index on `email` in `suppressed_recipients` (unique constraint)

**Query Optimization**:
- Use relay pagination for large result sets
- Limit event history queries to reasonable time ranges
- Cache suppression list in KV (future optimization)

---

### 5. Security Considerations

**Authentication**:
- tRPC routes: Protected by JWT authentication
- SNS webhook: Must validate SNS signature (critical)

**Data Privacy**:
- Email content contains PII - handle per GDPR/privacy policies
- Consider encryption at rest for sensitive email content

**AWS Credentials**:
- Store in Cloudflare Secrets Store (not in code)
- Rotate IAM keys regularly
- Use minimal IAM permissions (only `ses:SendEmail`, `ses:SendRawEmail`)

---

### 6. Monitoring & Observability

**Metrics to Track**:
- Email send success rate (by stream)
- Email send latency
- Bounce rate (hard vs soft)
- Complaint rate (must stay < 0.1%)
- Event processing latency

**Logging**:
- Log all SES API errors
- Log suppression additions
- Log SNS webhook failures

**Alerts**:
- Complaint rate > 0.1% (critical)
- Bounce rate > 5% (warning)
- SES API errors > threshold

---

### 7. Future Enhancements

**Template System**:
- Implement `email-templates` domain
- Add variable substitution
- Support template versioning (A/B testing)

**List-Unsubscribe**:
- Add `List-Unsubscribe` and `List-Unsubscribe-Post` headers
- Implement unsubscribe endpoint
- Sync with SES Subscriptions feature

**Analytics**:
- Aggregate deliverability metrics
- Track open/click rates (requires SES open/click tracking)
- Dashboard for stream performance

**Queue System**:
- Add email queue for retry logic
- Implement rate limiting per stream
- Support scheduled sends

**Attachments**:
- Store attachments in R2
- Generate presigned URLs
- Use `sendRawEmail` for MIME encoding

---

## Files to Create Summary

### Domain: email-management

```
src/email-management/
├── entities/
│   ├── interfaces.ts              # IEmail, IEmailEntity
│   ├── email.entity.ts            # Email business logic
│   └── index.ts
├── use-cases/
│   ├── interfaces.ts              # IEmailService, DTOs
│   ├── email.service.ts           # Email orchestration
│   └── index.ts
├── routes/
│   ├── email.tRPC-route.ts        # tRPC routes
│   └── test.routes.ts             # Test endpoint
└── validations/
    └── email.validation.ts        # Zod schemas
```

---

### Domain: email-events

```
src/email-events/
├── entities/
│   ├── interfaces.ts                       # IEmailEvent, ISuppressedRecipient
│   ├── email-event.entity.ts               # Event business logic
│   ├── suppressed-recipient.entity.ts      # Suppression logic
│   └── index.ts
├── use-cases/
│   ├── interfaces.ts                       # Service interfaces
│   ├── email-event.service.ts              # Event processing
│   ├── suppression.service.ts              # Suppression management
│   └── index.ts
├── routes/
│   ├── email-event.tRPC-route.ts           # tRPC routes
│   └── sns-webhook.routes.ts               # SNS webhook
└── validations/
    ├── email-event.validation.ts           # Event validation
    └── sns-notification.validation.ts      # SNS payload validation
```

---

### Integration Layer

```
src/apps/integrations/aws-ses/
├── interfaces.ts                  # ISESClient, request/response types
├── ses-client.ts                  # SES client implementation
└── index.ts
```

---

### Database Layer

```
src/apps/database/
├── schemas/
│   ├── email.schema.ts                     # Emails table
│   ├── email-event.schema.ts               # Email events table
│   └── suppressed-recipient.schema.ts      # Suppression list table
└── repositories/
    ├── email.repository.ts                 # Email data access
    ├── email-event.repository.ts           # Event data access
    └── suppression.repository.ts           # Suppression data access
```

---

### Migrations

```
migrations/
├── 0001_create_emails_table.sql
├── 0002_create_email_events_table.sql
└── 0003_create_suppressed_recipients_table.sql
```

---

### Shared

```
src/shared/enums/
├── email-stream.enum.ts           # EmailStream enum + config
└── ses-event-type.enum.ts         # SESEventType enum
```

---

### Updates to Existing Files

```
src/apps/factories/service.factory.ts    # Add email services
src/trpc-router.ts                       # Add email routers
src/rest-router.ts                       # Add SNS webhook route
```

---

## Dependencies to Install

**Add to `package.json`**:

```json
{
  "dependencies": {
    "aws4fetch": "^1.0.18"
  }
}
```

**Already Available**:
- `hono` - HTTP framework
- `@hono/zod-validator` - Validation
- `drizzle-orm` - ORM
- `nanoid` - ID generation
- `zod` - Schema validation

---

## Conclusion

This architecture provides a solid foundation for email functionality following Clean Architecture and Screaming Architecture principles. The three-domain structure (email-management, email-events, email-templates) ensures clear separation of concerns while maintaining flexibility for future enhancements.

**Key Strengths**:
- Clear domain boundaries (Single Responsibility)
- Entities own business logic (framework-agnostic)
- Services orchestrate use cases
- Infrastructure dependencies are injected
- Database access abstracted via repositories
- Extensible for templates, analytics, queue systems

**Next Steps**:
1. Review and approve this architecture
2. Begin implementation following the sequence in Phase 1
3. Test each phase incrementally
4. Deploy to dev environment and test with AWS SES sandbox
5. Request production access from AWS
6. Deploy to production and monitor deliverability metrics

---

**Document Version**: 1.0  
**Last Updated**: 2025-12-08  
**Status**: AWAITING APPROVAL FOR IMPLEMENTATION
