/**
 * Email Stream Enumeration
 *
 * Represents the six SES Configuration Sets for different email types.
 * Each stream has specific sending characteristics and compliance requirements.
 */
export enum EmailStream {
  /** Transactional emails (account, receipts, auth codes) - From: notify@10x.io */
  TRANSACTIONAL = 'txn',

  /** Workspace activity notifications - From: updates@10x.io */
  WORKSPACE = 'work',

  /** Community digests, replies, mentions - From: digest@10x.io */
  COMMUNITY = 'community',

  /** Newsletter/editorial content - From: hello@10x.io */
  NEWS = 'news',

  /** Promotional emails - From: hi@10x.io */
  PROMOTIONAL = 'insider',

  /** Application-specific notifications - From: notify@10x.io */
  APPS = 'apps',
}

/**
 * Email stream metadata for sending configuration
 */
export const EMAIL_STREAM_CONFIG = {
  [EmailStream.TRANSACTIONAL]: {
    from: 'notify@10x.io',
    displayName: '10x Notifications',
    requiresUnsubscribe: false,
    description: 'Transactional (account, receipts, auth codes)',
  },
  [EmailStream.WORKSPACE]: {
    from: 'updates@10x.io',
    displayName: '10x Workspace Updates',
    requiresUnsubscribe: false, // May require if volume rises
    description: 'Workspace activity notifications',
  },
  [EmailStream.COMMUNITY]: {
    from: 'digest@10x.io',
    displayName: '10x Community',
    requiresUnsubscribe: true,
    description: 'Digests, replies, mentions',
  },
  [EmailStream.NEWS]: {
    from: 'hello@10x.io',
    displayName: '10x News',
    requiresUnsubscribe: true,
    description: 'Newsletter/editorial content',
  },
  [EmailStream.PROMOTIONAL]: {
    from: 'hi@10x.io',
    displayName: '10x Insider',
    requiresUnsubscribe: true,
    description: 'Promotional emails',
  },
  [EmailStream.APPS]: {
    from: 'notify@10x.io',
    displayName: '10x Apps',
    requiresUnsubscribe: false,
    description: 'Application-specific notifications',
  },
} as const;
