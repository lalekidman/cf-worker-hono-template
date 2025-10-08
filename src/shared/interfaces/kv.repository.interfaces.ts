/**
 * Base interface for KV repository operations
 * Designed for ephemeral key-value storage with TTL support
 */
export interface IBaseKVRepository<T> {
  /**
   * Store entity with optional TTL
   */
  store(key: string, entity: T, ttlSeconds?: number): Promise<void>;
  
  /**
   * Retrieve entity by key
   */
  retrieve(key: string): Promise<T | null>;
  
  /**
   * Delete entity by key
   */
  delete(key: string): Promise<void>;
  
  /**
   * Check if key exists
   */
  exists(key: string): Promise<boolean>;
  
  /**
   * Update TTL for existing key
   */
  updateTTL(key: string, ttlSeconds: number): Promise<void>;
}
export interface ICollaborationRoomListOption {
  instanceId?: string
  limit?: number
  includeInactive?: boolean
}
