/**
 * Email Status Enumeration
 *
 * Tracks the lifecycle state of an email from creation through delivery.
 */
export enum EmailStatus {
  /** Email created but not yet sent to SES */
  PENDING = 'pending',

  /** Email successfully sent to SES (accepted for delivery) */
  SENT = 'sent',

  /** Email delivery confirmed by SES (Delivery event received) */
  DELIVERED = 'delivered',

  /** Email bounced (soft or hard bounce) */
  BOUNCED = 'bounced',

  /** Email marked as spam/complaint */
  COMPLAINED = 'complained',

  /** Email rejected by SES (invalid recipient, etc.) */
  REJECTED = 'rejected',

  /** Email failed to send (SES API error, validation failure, etc.) */
  FAILED = 'failed',
}
