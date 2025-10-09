// WebSocket user data interface
export interface WebSocketUser {
  id: string;
  name: string;
  avatar?: string;
  joinedAt: number;
  lastSeen: number;
}

// WebSocket message types
export interface WebSocketMessage {
  id?: string;
  type: 'message' | 'system' | 'user_joined' | 'user_left' | 'typing' | 'stop_typing' | 'error' | 'ack' | 'list_messages' | 'messages_list' | 'message_updated' | 'message_deleted' | 'message_published' | 'message_unpublished';
  data: any;
  timestamp: number;
  userId?: string;
  tempId?: string; // For optimistic updates
}

// Room state interface
export interface RoomState {
  threadId: string;
  users: Map<string, WebSocketUser>;
  lastActivity: number;
  messageCount: number;
  typingUsers: Set<string>;
}

// Message cache entry
export interface CachedMessage {
  id: string;
  text: string;
  json?: any;
  contentType: string;
  authorId: string;
  threadId: string;
  published: boolean;
  publishedAt?: number;
  createdAt: number;
  tempId?: string;
}

// WebSocket connection info
export interface ConnectionInfo {
  threadId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
}

// Typing indicator data
export interface TypingData {
  userId: string;
  userName: string;
  isTyping: boolean;
}

// Error message data
export interface ErrorData {
  code: string;
  message: string;
  details?: any;
}