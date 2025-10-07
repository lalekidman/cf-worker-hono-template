// Entity Factory - Centralized entity creation with dependency injection
import { makeMessageEntity, IMessageEntity, IMessage } from "@/message-management/entities";
import { makeContentThreadEntity, IContentThreadEntity, IContentThread } from "@/content-thread-management/entities";
import { makeChatRoomEntity, IChatRoomEntity, IChatRoom } from "@/chat-room-management/entities";
import { IEntityBaseDependencies } from "@/shared/utils/entities";

export class EntityFactory {
  private readonly baseDependencies: IEntityBaseDependencies;

  constructor() {
    // Define common dependencies for all entities
    this.baseDependencies = {
      generateId: () => crypto.randomUUID(),
    };
  }

  // Message Entity Factory
  makeMessageEntityClass() {
    return makeMessageEntity({
      ...this.baseDependencies,
      sanitizeText: this.sanitizeText.bind(this),
    });
  }

  makeMessageEntity(data?: Partial<IMessage>): IMessageEntity {
    const MessageEntityClass = this.makeMessageEntityClass();
    return new MessageEntityClass(data);
  }

  // Content Thread Entity Factory
  makeContentThreadEntityClass() {
    return makeContentThreadEntity(this.baseDependencies);
  }

  makeContentThreadEntity(data?: Partial<IContentThread>): IContentThreadEntity {
    const ContentThreadEntityClass = this.makeContentThreadEntityClass();
    return new ContentThreadEntityClass(data);
  }

  // Chat Room Entity Factory
  makeChatRoomEntityClass() {
    return makeChatRoomEntity(this.baseDependencies);
  }

  makeChatRoomEntity(data?: Partial<IChatRoom>): IChatRoomEntity {
    const ChatRoomEntityClass = this.makeChatRoomEntityClass();
    return new ChatRoomEntityClass(data);
  }

  // Utility methods for dependencies
  private sanitizeText(text: string): string {
    if (!text || typeof text !== 'string') {
      return '';
    }
    
    try {
      // Enhanced text sanitization
      let sanitized = text
        .trim()
        .replace(/\s+/g, ' ') // Normalize whitespace
        .replace(/<[^>]*>/g, '') // Strip HTML tags
        .replace(/[^\x20-\x7E\u00A0-\u024F\u0400-\u04FF]/g, '') // Keep basic Latin, extended Latin, and Cyrillic
        .substring(0, 10000); // Limit length

      // Basic harmful content detection (simple keyword check)
      const harmfulPatterns = [
        /javascript:/gi,
        /data:/gi,
        /vbscript:/gi,
        /onload/gi,
        /onerror/gi,
        /<script/gi,
        /<iframe/gi
      ];

      for (const pattern of harmfulPatterns) {
        if (pattern.test(sanitized)) {
          console.warn('Potentially harmful content detected and removed');
          sanitized = sanitized.replace(pattern, '[REMOVED]');
        }
      }

      return sanitized;
    } catch (error) {
      console.error('Text sanitization error:', error);
      return text.trim().substring(0, 1000); // Fallback to basic sanitization
    }
    
    // TODO: Add more sophisticated sanitization:
    // - Advanced HTML entity encoding
    // - Professional profanity filtering
    // - ML-based harmful content detection
    // - Link validation and safety checks
    // - Unicode normalization
  }

  // Factory method to get entity class constructors
  getEntityClasses() {
    return {
      MessageEntity: this.makeMessageEntityClass(),
      ContentThreadEntity: this.makeContentThreadEntityClass(),
      ChatRoomEntity: this.makeChatRoomEntityClass(),
    };
  }
}