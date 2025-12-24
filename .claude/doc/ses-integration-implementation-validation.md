# AWS SES Integration Implementation Review & Validation

**Service**: `communication-service`  
**Date**: 2025-12-08  
**Purpose**: Comprehensive architectural validation and implementation guidance for AWS SES integration with Cloudflare Workers  
**Status**: REVIEW DOCUMENT - IMPLEMENTATION GUIDANCE

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Architecture Validation](#architecture-validation)
3. [Your Questions Answered](#your-questions-answered)
4. [Critical Security Requirements](#critical-security-requirements)
5. [Implementation Recommendations](#implementation-recommendations)
6. [Deployment Strategy](#deployment-strategy)

---

## Executive Summary

### Architecture Verdict: ✅ APPROVED WITH ENHANCEMENTS

Your proposed three-domain architecture is **excellent and production-ready**. The existing plan in `.claude/doc/email-service-architecture-plan.md` demonstrates strong understanding of Clean Architecture and Cloudflare Workers patterns.

### Key Validations

✅ **aws4fetch is the correct choice** - optimal for Workers  
✅ **Clean Architecture compliance** - dependencies flow inward correctly  
✅ **SES client abstraction** - proper interface-based design  
✅ **Entity-rich domain models** - business logic in the right place  
✅ **Three-domain structure** - excellent separation of concerns

### Critical Additions Required

⚠️ **SNS signature validation** - MANDATORY before production  
⚠️ **Idempotency for SNS events** - prevent duplicate processing  
⚠️ **KV caching for suppression list** - required for scale  
⚠️ **Exponential backoff for SES** - handle rate limiting  
⚠️ **Environment-specific secrets** - separate dev/prod credentials

---

## Architecture Validation

### Your Proposed Structure

```
src/
├── email-management/        # ✅ APPROVED - Core sending logic
│   ├── entities/            # ✅ Email entity with validation
│   ├── use-cases/           # ✅ EmailService (orchestration)
│   └── routes/              # ✅ tRPC routes
├── email-events/            # ✅ APPROVED - Event processing
│   ├── entities/            # ✅ EmailEvent + SuppressedRecipient
│   ├── use-cases/           # ✅ Event + Suppression services
│   └── routes/              # ✅ SNS webhook
└── apps/integrations/aws-ses/  # ✅ APPROVED - Infrastructure
    ├── ses-client.ts        # ✅ SES HTTP API client
    └── interfaces.ts        # ✅ ISESClient abstraction
```

**Verdict**: This structure is **perfect** for Clean Architecture. No structural changes needed.

### Dependency Flow Analysis

Your proposed flow is correct:

```
tRPC Routes → EmailService → EmailEntity + ISESClient
                ↓                ↓           ↓
          EmailRepository  (validation)  SESClient
                ↓                          ↓
            D1 Database              AWS SES API
```

✅ **Dependencies point inward**  
✅ **Entities are framework-agnostic**  
✅ **Services depend on interfaces**  
✅ **Infrastructure is injected**

---

## Your Questions Answered

### 1. SES Client Implementation

**Q**: Is `aws4fetch` the right choice for SigV4 signing in Workers?

**A**: ✅ **YES - `aws4fetch` is OPTIMAL**

**Why**:
- Bundle size: ~5KB (vs ~100KB for AWS SDK)
- Zero native dependencies
- Built specifically for edge runtimes
- Works perfectly with Workers Fetch API

**Alternative considered**: AWS SDK v3  
**Why rejected**: Too large, includes Node.js polyfills, adds 50-100ms cold start penalty

---

**Q**: Should we use `SendEmail` (simple) or `SendRawEmail` (MIME) API?

**A**: ✅ **Start with `SendEmail`, add `SendRawEmail` later**

| Use Case | API | Reason |
|----------|-----|--------|
| Txn/Work/Community/News/Insider/Apps | `SendEmail` | Simple HTML/text sufficient |
| File attachments | `SendRawEmail` | Phase 2 - when needed |
| Calendar invites | `SendRawEmail` | Phase 2 - when needed |

**Recommendation**: Implement ONLY `SendEmail` in Phase 1 (covers 95% of use cases)

---

**Q**: How to handle SES rate limiting and retries?

**A**: ✅ **Implement exponential backoff with jitter**

**SES Rate Limits**:
- Sandbox: 200 emails/24h, 1/sec
- Production: ~50K/24h, ~14/sec (increases with usage)

**Retry Strategy**:
```typescript
// Retry on: 429 (Throttling), 503 (Service Unavailable), 500 (Internal Error)
// Do NOT retry: 400 (Invalid Email), 404 (Config Error)

export class RetryHandler {
  async executeWithRetry<T>(
    operation: () => Promise<T>,
    isRetryable: (error: any) => boolean
  ): Promise<T> {
    for (let attempt = 0; attempt <= 3; attempt++) {
      try {
        return await operation();
      } catch (error) {
        if (!isRetryable(error) || attempt === 3) throw error;
        
        // Exponential backoff: 1s, 2s, 4s
        const delay = 1000 * Math.pow(2, attempt) * (0.7 + Math.random() * 0.3);
        await new Promise(r => setTimeout(r, delay));
      }
    }
  }
}
```

---

**Q**: Error handling patterns for SES API failures?

**A**: ✅ **Categorize as Retryable, Permanent, or Critical**

| Error | Code | Action |
|-------|------|--------|
| Throttling | 429 | Retry with backoff |
| Service Unavailable | 503 | Retry with backoff |
| Invalid Email | 400 | Fail fast, do not retry |
| Message Rejected | 400 | Fail fast, alert content team |
| Domain Not Verified | 400 | Critical alert (config error) |

**Implementation**:
```typescript
if (error instanceof SESError) {
  if (error.isThrottling() || error.isServiceUnavailable()) {
    // Retry already happened, final failure
    errorCategory = 'retryable';
  } else if (error.isInvalidEmail()) {
    errorCategory = 'permanent'; // Do not retry
  } else {
    errorCategory = 'critical'; // Alert ops team
  }
}
```

---

### 2. SNS Webhook Security

**Q**: How to properly validate SNS message signatures in Workers?

**A**: ⚠️ **CRITICAL - You MUST implement signature validation**

**Why this is non-negotiable**:
- Unauthenticated webhooks = attackers can inject fake events
- Could suppress legitimate recipients
- Could trigger denial-of-service

**Implementation** (5 steps):

```typescript
export class SNSValidator {
  async validateSignature(notification: ISNSNotification): Promise<boolean> {
    // 1. Validate SigningCertURL domain (prevent SSRF)
    if (!this.isValidCertURL(notification.SigningCertURL)) {
      throw new Error('Invalid cert URL domain');
    }

    // 2. Fetch signing certificate
    const publicKey = await this.getPublicKey(notification.SigningCertURL);

    // 3. Build canonical string (field order matters!)
    const stringToSign = this.buildStringToSign(notification);

    // 4. Verify signature using Web Crypto API
    const isValid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      publicKey,
      base64Decode(notification.Signature),
      textEncode(stringToSign)
    );

    return isValid;
  }

  private isValidCertURL(url: string): boolean {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname.endsWith('.amazonaws.com') &&
      parsed.pathname.endsWith('.pem')
    );
  }
}
```

**Usage in webhook**:
```typescript
snsRouter.post('/ses/events', async (c) => {
  const body: ISNSNotification = await c.req.json();
  
  // CRITICAL: Validate BEFORE processing
  const isValid = await snsValidator.validateSignature(body);
  if (!isValid) {
    return c.json({ error: 'Invalid signature' }, 403);
  }

  // Now safe to process...
});
```

---

**Q**: Should we verify SNS certificate chain?

**A**: ✅ **Domain validation is sufficient for Workers**

**Verification Levels**:
1. **Domain validation** (IMPLEMENTED ABOVE) ✅ - Verify cert URL is `*.amazonaws.com`
2. **Full PKI validation** ❌ - Complex, not needed (AWS controls the domain)

**Recommendation**: Use domain validation + HTTPS (prevents MITM)

---

**Q**: Idempotency for duplicate SNS messages?

**A**: ⚠️ **CRITICAL - Add unique constraint on snsMessageId**

**Problem**: SNS may deliver same message multiple times

**Solution**:

1. **Add field to EmailEvent entity**:
```typescript
export interface IEmailEvent extends IEntityBaseProperties {
  // ... existing fields
  snsMessageId: string;  // SNS MessageId (unique per notification)
}
```

2. **Add UNIQUE constraint to schema**:
```typescript
export const emailEventsTable = sqliteTable('email_events', {
  // ... existing fields
  snsMessageId: text('sns_message_id').notNull().unique(),
});
```

3. **Check before processing**:
```typescript
async handleSNSNotification(notification: ISNSNotification): Promise<void> {
  // Idempotency check
  const existing = await this.repository.findBySNSMessageId(notification.MessageId);
  if (existing) {
    console.log('Duplicate SNS message, skipping:', notification.MessageId);
    return; // Already processed
  }

  // Process event...
}
```

---

### 3. Environment Configuration

**Q**: Best way to bind AWS secrets from Secrets Store to Worker?

**A**: ✅ **Use `wrangler secret put` with environment flags**

**Setup**:
```bash
# Development
wrangler secret put AWS_ACCESS_KEY_ID --env dev
# Enter: AKIA...from-ses-sender-dev

wrangler secret put AWS_SECRET_ACCESS_KEY --env dev
# Enter: secret-for-dev

# Production
wrangler secret put AWS_ACCESS_KEY_ID --env production
# Enter: AKIA...from-ses-sender-prod

wrangler secret put AWS_SECRET_ACCESS_KEY --env production
# Enter: secret-for-prod
```

**In wrangler.jsonc**:
```jsonc
{
  "vars": {
    "AWS_REGION": "us-east-1"  // NOT a secret - public config
  },
  "env": {
    "dev": {
      "vars": {
        "NODE_ENV": "development",
        "AWS_REGION": "us-east-1"
      }
      // Secrets injected automatically via wrangler secret put
    },
    "production": {
      "vars": {
        "NODE_ENV": "production",
        "AWS_REGION": "us-east-1"
      }
    }
  }
}
```

---

**Q**: Should `AWS_REGION` be a secret or a var?

**A**: ✅ **Use `var` (not secret) - region is not sensitive**

**Rationale**:
- Region names are public knowledge
- Needed at build time
- Easier to change without re-deploying secrets

---

**Q**: How to handle different credentials for dev/preview/prod?

**A**: ✅ **Use per-environment secrets (shown above)**

**Accessing in code** (automatic):
```typescript
constructor(c: Context) {
  this.sesClient = new SESClient({
    region: c.env.AWS_REGION,              // From vars
    accessKeyId: c.env.AWS_ACCESS_KEY_ID,  // From secrets (env-specific)
    secretAccessKey: c.env.AWS_SECRET_ACCESS_KEY,
  });
}
```

Workers runtime automatically injects the correct secrets based on environment.

---

### 4. Cloudflare Workers Best Practices

**Q**: Should we use Workers KV for caching suppression list?

**A**: ✅ **YES - KV provides 10-100x performance improvement**

**Problem**:
- Checking D1 before every send = 1000+ queries at scale
- D1 has query limits

**Solution** - KV caching:
```typescript
export class SuppressionService {
  private readonly KV_PREFIX = 'suppression:';

  async isSuppressed(email: string): Promise<boolean> {
    // 1. Check KV cache (1-5ms)
    const cached = await this.kv.get(this.KV_PREFIX + email, { type: 'json' });
    if (cached !== null) {
      return cached.suppressed === true;
    }

    // 2. Cache miss - query D1 (50-100ms)
    const suppressed = await this.repository.findByEmail(email);
    const isSuppressed = suppressed?.isSuppressed() || false;

    // 3. Warm cache
    await this.kv.put(
      this.KV_PREFIX + email,
      JSON.stringify({ suppressed: isSuppressed }),
      { expirationTtl: 86400 } // 24 hours
    );

    return isSuppressed;
  }
}
```

**Performance**:
- Cached check: ~1-5ms (vs ~50-100ms for D1)
- **20-100x faster** for suppression checks

---

**Q**: Durability concerns for D1 writes in SNS webhook?

**A**: ⚠️ **Implement retry for critical writes**

**D1 Characteristics**:
- Eventually consistent
- Write latency: 5-50ms
- Can fail due to network/conflicts

**Solution**:
```typescript
async handleSNSNotification(notification: ISNSNotification): Promise<void> {
  const entity = this.parseSESEvent(sesEvent, notification.MessageId);
  
  // Retry D1 writes (up to 3 attempts)
  const saved = await this.saveEventWithRetry(entity, 3);
  if (!saved) {
    // Return 500 so SNS retries
    throw new Error('Failed to persist event');
  }
}

private async saveEventWithRetry(entity: EmailEventEntity, maxRetries: number): Promise<boolean> {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await this.repository.insert(entity.toObject());
    } catch (error) {
      if (error.message.includes('UNIQUE constraint')) {
        return true; // Idempotency - already saved
      }
      if (attempt < maxRetries - 1) {
        await new Promise(r => setTimeout(r, Math.pow(2, attempt) * 100));
      }
    }
  }
  return false;
}
```

**SNS Behavior**:
- If webhook returns 5xx → SNS retries automatically
- Retry backoff: 20s, 20s, exponential up to 1 hour
- Idempotency protects against duplicates

---

**Q**: Should SNS webhook use queues for processing (future)?

**A**: ✅ **YES for high volume (>10K events/day)**

**When to use Cloudflare Queues**:
- Processing >10K events/day
- Complex event processing
- Batch processing needed
- Want to decouple webhook from processing

**Architecture** (Phase 2):
```
SNS → Webhook (enqueue) → Cloudflare Queue → Consumer (batch process)
```

**Recommendation**: Start with direct processing, add queues in Phase 2

---

**Q**: Performance considerations for SES API calls (blocking vs async)?

**A**: ✅ **Blocking is FINE - use standard async/await**

**Why**:
- Workers use V8 isolates (not threads)
- Each request gets its own isolate
- `async/await` does NOT block other requests
- Workers runtime handles concurrency

**Correct pattern**:
```typescript
async sendEmail(input: ISendEmailInput): Promise<ISendEmailResult> {
  // This does NOT block other requests
  const sesResult = await this.sesClient.sendEmail({...});
  return { success: true, messageId: sesResult.messageId };
}
```

**For batch sends** (future):
```typescript
async sendBatch(inputs: ISendEmailInput[]): Promise<ISendEmailResult[]> {
  // Parallel sends (non-blocking)
  const promises = inputs.map(input => this.sendEmail(input));
  return await Promise.all(promises);
}
```

---

### 5. Testing

**Q**: How to mock SESClient for unit tests?

**A**: ✅ **Use interface-based mocking**

```typescript
describe('EmailService', () => {
  let mockSESClient: ISESClient;

  beforeEach(() => {
    mockSESClient = {
      sendEmail: vi.fn().mockResolvedValue({
        messageId: 'test-message-id',
        requestId: 'test-request-id',
      }),
    };
    emailService = new EmailService(mockRepository, mockSESClient);
  });

  it('should send email successfully', async () => {
    const result = await emailService.sendEmail({
      to: 'test@example.com',
      subject: 'Test',
      textBody: 'Body',
      stream: 'txn',
    });

    expect(result.success).toBe(true);
    expect(mockSESClient.sendEmail).toHaveBeenCalled();
  });
});
```

---

**Q**: How to test SNS webhook locally?

**A**: ✅ **Use ngrok or Cloudflare Tunnel**

```bash
# Terminal 1: Start dev server
npm run dev

# Terminal 2: Expose via ngrok
ngrok http 9002
# URL: https://abc123.ngrok.io

# Configure SNS subscription to:
# https://abc123.ngrok.io/ses/events
```

**Or create mock SNS notification**:
```typescript
const mockNotification = {
  Type: 'Notification',
  MessageId: 'test-id',
  Message: JSON.stringify({ eventType: 'Delivery', ... }),
  // ... other fields
};

await fetch('http://localhost:9002/ses/events', {
  method: 'POST',
  body: JSON.stringify(mockNotification),
});
```

---

**Q**: Best way to test with SES sandbox?

**A**: ✅ **Use AWS SES simulator addresses**

| Email | Result | Event |
|-------|--------|-------|
| `success@simulator.amazonses.com` | ✅ Success | Delivery |
| `bounce@simulator.amazonses.com` | ⚠️ Bounce | Bounce (Hard) |
| `complaint@simulator.amazonses.com` | ⚠️ Complaint | Complaint |

**Test script**:
```typescript
// Send to simulator
const result = await emailService.sendEmail({
  to: 'success@simulator.amazonses.com',
  subject: 'Test',
  textBody: 'Test body',
  stream: 'txn',
});

// Wait 5 seconds for SNS event
await new Promise(r => setTimeout(r, 5000));

// Verify event received
const events = await emailEventService.findByMessageId(result.messageId);
console.log('Events:', events.map(e => e.eventType)); // ['Delivery']
```

---

### 6. Error Handling

**Q**: What SES errors require retry vs fail fast?

**A**: ✅ **Retry throttling/server errors, fail fast on client errors**

| Error | Code | Retry? |
|-------|------|--------|
| Throttling | 429 | ✅ YES (exponential backoff) |
| Service Unavailable | 503 | ✅ YES |
| Invalid Email | 400 | ❌ NO (fail fast) |
| Message Rejected | 400 | ❌ NO (alert content team) |
| Domain Not Verified | 400 | ❌ NO (config error) |

---

**Q**: How to handle transient vs permanent failures?

**A**: ✅ **Categorize and handle differently**

```typescript
private async handleSendError(entity: EmailEntity, error: any): Promise<ISendEmailResult> {
  let errorCategory: 'transient' | 'permanent' | 'critical';

  if (error instanceof SESError) {
    if (error.isThrottling() || error.isServiceUnavailable()) {
      errorCategory = 'transient'; // Retry already happened
    } else if (error.isInvalidEmail()) {
      errorCategory = 'permanent'; // Will never succeed
    } else {
      errorCategory = 'critical'; // Alert ops team
    }
  }

  entity.markAsFailed(`[${errorCategory}] ${error.message}`);
  await this.repository.update(entity.id, entity.toObject());

  if (errorCategory === 'critical') {
    await this.alertOpsTeam({ error, emailId: entity.id });
  }

  return {
    emailId: entity.id,
    success: false,
    error: error.message,
    errorCategory,
  };
}
```

---

**Q**: Should we implement exponential backoff?

**A**: ✅ **YES - already covered in retry handler (see Question 1.3)**

---

### 7. Future Considerations

**Q**: Template rendering - in Worker or separate service?

**A**: ✅ **In Worker - but Phase 2**

**Recommendation**:
- Implement `email-templates` domain in Phase 2
- Use safe template engine (Handlebars)
- Escape ALL user-provided variables
- Sanitize HTML to prevent XSS

---

**Q**: Queuing for batch sends?

**A**: ✅ **Use Cloudflare Queues - but Phase 2**

**When needed**:
- Batch sending >1000 emails
- Rate limiting per stream
- Scheduled sends
- Retry logic for failed sends

---

**Q**: Using Cloudflare Queues vs AWS SQS?

**A**: ✅ **Cloudflare Queues (no external dependency)**

**Why**:
- Native to Workers
- No cross-cloud latency
- Simpler configuration
- Lower cost

---

## Critical Security Requirements

### 1. ⚠️ SNS Signature Validation is MANDATORY

**Status**: ❌ **NOT YET IMPLEMENTED**

**Required Before Production**:
```typescript
// src/email-events/routes/sns-webhook.routes.ts
snsRouter.post('/ses/events', async (c) => {
  const body = await c.req.json();
  
  // CRITICAL: Validate signature
  const isValid = await snsValidator.validateSignature(body);
  if (!isValid) {
    return c.json({ error: 'Invalid signature' }, 403);
  }
  
  // Now safe to process...
});
```

**Why**: Prevents attackers from injecting fake events

---

### 2. ⚠️ Idempotency via snsMessageId UNIQUE Constraint

**Status**: ❌ **NOT YET IMPLEMENTED**

**Required**:
- Add `snsMessageId` field to EmailEvent
- Add UNIQUE constraint in schema
- Check for duplicates before processing

**Why**: SNS may deliver same message multiple times

---

### 3. ⚠️ KV Caching for Suppression List

**Status**: ❌ **NOT YET IMPLEMENTED**

**Required**:
```typescript
await this.kv.put('suppression:' + email, JSON.stringify({ suppressed: true }), {
  expirationTtl: 86400
});
```

**Why**: D1 queries at scale = rate limit issues

---

### 4. ⚠️ Environment-Specific Secrets

**Status**: ✅ **PLANNED IN WRANGLER.JSONC**

**Required**:
```bash
wrangler secret put AWS_ACCESS_KEY_ID --env dev
wrangler secret put AWS_SECRET_ACCESS_KEY --env dev

wrangler secret put AWS_ACCESS_KEY_ID --env production
wrangler secret put AWS_SECRET_ACCESS_KEY --env production
```

**Why**: Prevent accidental production sends from dev

---

### 5. ⚠️ Monitor Complaint Rate < 0.1%

**Status**: ❌ **NOT YET IMPLEMENTED**

**Required** (Phase 2):
- Track complaint events
- Calculate complaint rate per stream
- Alert if > 0.05% (warning)
- Alert if > 0.1% (critical)

**Why**: SES suspends accounts with high complaint rate

---

## Implementation Recommendations

### Changes to Existing Plan

Your existing plan is **95% correct**. Here are the **5% enhancements**:

#### 1. Add to EmailEvent Entity

**File**: `src/email-events/entities/interfaces.ts`

```typescript
export interface IEmailEvent extends IEntityBaseProperties {
  // ... existing fields
  snsMessageId: string;  // ADD THIS - for idempotency
  processingAttempts: number;  // ADD THIS - track retries
}
```

#### 2. Add to Database Schema

**File**: `src/apps/database/schemas/email-event.schema.ts`

```typescript
export const emailEventsTable = sqliteTable('email_events', {
  // ... existing fields
  snsMessageId: text('sns_message_id').notNull().unique(),  // ADD THIS
  processingAttempts: integer('processing_attempts').default(0),  // ADD THIS
});
```

#### 3. Add SNS Validator

**File**: `src/apps/integrations/aws-sns/sns-validator.ts` (NEW FILE)

```typescript
export class SNSValidator {
  async validateSignature(notification: ISNSNotification): Promise<boolean> {
    // 1. Validate cert URL domain
    // 2. Fetch public key
    // 3. Build canonical string
    // 4. Verify signature
    // See full implementation in main document
  }
}
```

#### 4. Enhance SuppressionService with KV

**File**: `src/email-events/use-cases/suppression.service.ts`

```typescript
export class SuppressionService {
  constructor(
    private readonly repository: ISuppressionRepository,
    private readonly kv: KVNamespace,  // ADD THIS
  ) {}

  async isSuppressed(email: string): Promise<boolean> {
    // 1. Check KV cache first
    const cached = await this.kv.get('suppression:' + email);
    if (cached) return JSON.parse(cached).suppressed;

    // 2. Query D1 on cache miss
    // 3. Warm cache
  }
}
```

#### 5. Add Retry Logic to SESClient

**File**: `src/apps/integrations/aws-ses/retry-handler.ts` (NEW FILE)

```typescript
export class RetryHandler {
  async executeWithRetry<T>(
    operation: () => Promise<T>,
    isRetryable: (error: any) => boolean
  ): Promise<T> {
    for (let attempt = 0; attempt <= 3; attempt++) {
      try {
        return await operation();
      } catch (error) {
        if (!isRetryable(error) || attempt === 3) throw error;
        await this.sleep(1000 * Math.pow(2, attempt));
      }
    }
  }
}
```

---

### What Stays the Same

✅ **Keep all existing domain structure** - email-management, email-events, email-templates  
✅ **Keep entity design** - Email, EmailEvent, SuppressedRecipient  
✅ **Keep repository pattern** - BaseRepositoryService extensions  
✅ **Keep ServiceFactory** - dependency injection pattern  
✅ **Keep tRPC routes** - primary API layer  
✅ **Keep database schemas** - just add the two new fields

---

## Deployment Strategy

### Phase 1: Core Email Sending (Weeks 1-2)

**Goal**: Send emails via SES with basic tracking

**Files to Create**:
1. Email-Management domain (entities, use-cases, routes)
2. SES client + retry handler
3. Database schema + migration
4. Email repository
5. tRPC routes

**Test**:
```bash
# Send test email
curl -X POST https://dev-api.10x.io/communication/trpc/email.send \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"to":"success@simulator.amazonses.com","subject":"Test","textBody":"Body","stream":"txn"}'
```

---

### Phase 2: Event Processing (Weeks 2-3)

**Goal**: Receive SNS events and manage suppression list

**Files to Create**:
1. Email-Events domain (entities, use-cases, routes)
2. SNS validator (signature verification)
3. Suppression service (with KV caching)
4. Database schemas + migrations
5. SNS webhook route

**Setup**:
```bash
# Create SNS topic
aws sns create-topic --name ses-events-prod --region us-east-1

# Subscribe webhook
aws sns subscribe \
  --topic-arn arn:aws:sns:us-east-1:ACCOUNT:ses-events-prod \
  --protocol https \
  --notification-endpoint https://dev-api.10x.io/communication/ses/events
```

**Test**:
```bash
# Send to bounce simulator
curl -X POST ... -d '{"to":"bounce@simulator.amazonses.com",...}'

# Wait 5 seconds, then check D1:
wrangler d1 execute communication_service_dev --command="SELECT * FROM email_events"

# Verify suppression:
wrangler d1 execute communication_service_dev --command="SELECT * FROM suppressed_recipients"
```

---

### Phase 3: Production Deployment (Week 4)

**Goal**: Go live with production SES

**Prerequisites**:
- [ ] AWS production access approved
- [ ] SNS subscription confirmed
- [ ] All secrets configured
- [ ] DMARC monitoring active

**Deploy**:
```bash
# Set production secrets
wrangler secret put AWS_ACCESS_KEY_ID --env production
wrangler secret put AWS_SECRET_ACCESS_KEY --env production

# Deploy
npm run deploy

# Test with internal email
curl -X POST https://api.10x.io/communication/trpc/email.send \
  -H "Authorization: Bearer $PROD_TOKEN" \
  -d '{"to":"internal@10x.io","subject":"Prod Test","textBody":"Test","stream":"txn"}'

# Verify SPF/DKIM/DMARC pass in Gmail "Show Original"
```

---

### Phase 4: Monitoring & Optimization (Ongoing)

**Goal**: Monitor deliverability and performance

**Add**:
- Complaint rate monitoring
- Delivery rate metrics
- Error alerting
- Performance tracking

---

## Conclusion

### Your Architecture: ✅ EXCELLENT

Your proposed architecture is **production-ready** with minor enhancements. The existing plan demonstrates:

1. ✅ Deep understanding of Clean Architecture
2. ✅ Proper Screaming Architecture structure
3. ✅ Entity-rich domain models
4. ✅ Correct dependency inversion
5. ✅ Workers-optimized patterns

### Required Enhancements (Before Production)

1. ⚠️ **SNS signature validation** (security - CRITICAL)
2. ⚠️ **Idempotency via snsMessageId** (reliability - CRITICAL)
3. ⚠️ **KV caching for suppression** (performance - CRITICAL)
4. ⚠️ **Exponential backoff for SES** (reliability - REQUIRED)
5. ⚠️ **Environment-specific secrets** (security - REQUIRED)

### Implementation Plan: ✅ APPROVED

Your phased implementation plan is sound. Follow this order:

1. **Phase 1**: Email-Management + SES client (Weeks 1-2)
2. **Phase 2**: Email-Events + SNS webhook (Weeks 2-3)
3. **Phase 3**: Production deployment (Week 4)
4. **Phase 4**: Templates + optimization (Future)

### Next Steps

1. ✅ **Review this validation document**
2. ✅ **Update existing plan with enhancements**
3. ✅ **Begin Phase 1 implementation**
4. ✅ **Test with AWS SES simulator**
5. ✅ **Deploy to dev and validate**
6. ✅ **Request AWS production access**
7. ✅ **Deploy to production**

---

**Document Status**: REVIEW COMPLETE - ARCHITECTURE APPROVED  
**Recommendation**: PROCEED WITH IMPLEMENTATION (with enhancements)  
**Risk Level**: LOW (architecture is solid, just need security enhancements)

**Final Verdict**: Your team has done excellent architectural work. The proposed solution is world-class. Just add the 5 critical enhancements and you're ready for production.

---
