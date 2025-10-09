import { DurableObject } from 'cloudflare:workers';
import {
  WebSocketUser,
  WebSocketMessage,
  RoomState,
  CachedMessage,
  ConnectionInfo,
  TypingData,
  ErrorData
} from './interfaces/websocket.interface';

export class MessageRoomDO extends DurableObject<Cloudflare.Env> {
  private sessions: Map<WebSocket, WebSocketUser> = new Map();
  private roomState: RoomState | null = null;
  private messageCache: Map<string, CachedMessage> = new Map();
  private readonly MESSAGE_CACHE_SIZE = 1000; // Supports up to 1000 messages from D1
  private readonly MESSAGE_CACHE_TTL = 5 * 60 * 1000; // 5 minutes
  private messagesLoaded: boolean = false; // Track if messages have been loaded from D1

  constructor(
    ctx: DurableObjectState,
    env: Cloudflare.Env
  ) {
    super(ctx, env);
    // Messages will be loaded lazily on first request
  }

  private async loadMessagesForTarget(targetId: string): Promise<void> {
    try {
      // Parse targetId to determine query parameters
      const filters = this.parseTargetId(targetId);

      // Query D1 for recent messages (limit to MESSAGE_CACHE_SIZE)
      const query = this.buildD1Query(filters);
      const result = await this.env.DB.prepare(query.sql)
        .bind(...query.params)
        .all();

      if (result.results) {
        // Convert D1 results to CachedMessage format
        for (const row of result.results) {
          const cachedMessage: CachedMessage = {
            id: row.id as string,
            text: row.content as string,
            json: row.metadata as any,
            contentType: row.contentType as string,
            authorId: row.authorId as string,
            threadId: (row.threadId || row.chatRoomId || '') as string,
            published: Boolean(row.published),
            publishedAt: row.publishedAt ? new Date(row.publishedAt as string).getTime() : undefined,
            createdAt: new Date(row.createdAt as string).getTime()
          };
          this.messageCache.set(cachedMessage.id, cachedMessage);
        }
        console.log(`[MessageRoomDO] Loaded ${result.results.length} messages from D1 for target ${targetId}`);
      }
    } catch (error) {
      console.error('[MessageRoomDO] Error loading messages from D1:', error);
      // Continue execution with empty cache
    }
  }

  private parseTargetId(targetId: string): Record<string, string> {
    // Parse composite keys: organizationId::channelId or simple IDs
    if (targetId.includes('::')) {
      const [location, organizationId, channelId] = targetId.split('::');
      return { organizationId, channelId, location};
    }

    // Assume it's either chatRoomId or threadId
    // We'll try both in the query
    return { id: targetId };
  }

  private buildD1Query(filters: Record<string, string>): { sql: string; params: any[] } {
    const params: any[] = [];
    const whereClauses: string[] = [];

    if (filters.organizationId && filters.channelId) {
      whereClauses.push('organization_id = ?');
      params.push(filters.organizationId);
      whereClauses.push('channel_id = ?');
      params.push(filters.channelId);
    } else if (filters.id) {
      whereClauses.push('(chat_room_id = ? OR thread_id = ?)');
      params.push(filters.id);
      params.push(filters.id);
    }

    whereClauses.push('deleted = ?');
    params.push(0); // SQLite uses 0 for false

    const whereClause = whereClauses.join(' AND ');
    const sql = `
      SELECT id, content, metadata, content_type as contentType, author_id as authorId, thread_id as threadId, chat_room_id as chatRoomId, published, published_at as publishedAt, created_at as createdAt
      FROM messages
      WHERE ${whereClause}
      ORDER BY created_at DESC
      LIMIT ?
    `;
    params.push(this.MESSAGE_CACHE_SIZE);

    return { sql, params };
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/websocket') {
      return this.handleWebSocketUpgrade(request);
    }

    if (url.pathname === '/room-info') {
      return this.handleRoomInfo();
    }

    if (url.pathname === '/notify' && request.method === 'POST') {
      return this.handleNotification(request);
    }

    if (url.pathname === '/messages' && request.method === 'GET') {
      return this.handleMessagesList(url);
    }

    return new Response('Not Found', { status: 404 });
  }

  private async handleWebSocketUpgrade(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const upgradeHeader = request.headers.get('Upgrade');

    if (!upgradeHeader || upgradeHeader !== 'websocket') {
      return new Response('Expected Upgrade: websocket', { status: 426 });
    }

    // Extract connection parameters
    const threadId = url.searchParams.get('threadId');
    const userId = url.searchParams.get('userId');
    const userName = url.searchParams.get('userName');
    const userAvatar = url.searchParams.get('userAvatar');

    if (!threadId || !userId || !userName) {
      return new Response('Missing required parameters: threadId, userId, userName', { status: 400 });
    }

    const connectionInfo: ConnectionInfo = {
      threadId,
      userId,
      userName,
      userAvatar: userAvatar || undefined
    };

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    await this.handleNewWebSocket(server, connectionInfo);

    return new Response(null, {
      status: 101,
      webSocket: client,
    });
  }

  private async handleRoomInfo(): Promise<Response> {
    if (!this.roomState) {
      return new Response(JSON.stringify({ 
        users: [], 
        messageCount: 0, 
        lastActivity: null 
      }), {
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const users = Array.from(this.roomState.users.values());
    return new Response(JSON.stringify({
      users,
      messageCount: this.roomState.messageCount,
      lastActivity: this.roomState.lastActivity,
      typingUsers: Array.from(this.roomState.typingUsers)
    }), {
      headers: { 'Content-Type': 'application/json' }
    });
  }

  private async handleNotification(request: Request): Promise<Response> {
    try {
      const notification = await request.json() as any;
      
      // Only broadcast if there are active sessions
      if (this.sessions.size === 0) {
        return new Response('OK', { status: 200 });
      }

      switch (notification.type) {
        case 'message_created':
          await this.broadcastMessageCreated(notification.data);
          break;
        case 'message_updated':
          await this.broadcastMessageUpdated(notification.data);
          break;
        case 'message_deleted':
          await this.broadcastMessageDeleted(notification.data);
          break;
        case 'message_published':
          await this.broadcastMessagePublished(notification.data);
          break;
        case 'message_unpublished':
          await this.broadcastMessageUnpublished(notification.data);
          break;
        default:
          console.warn('Unknown notification type:', notification.type);
      }

      return new Response('OK', { status: 200 });
    } catch (error) {
      console.error('Error handling notification:', error);
      return new Response('Internal Server Error', { status: 500 });
    }
  }

  private async broadcastMessageCreated(messageData: any): Promise<void> {
    // Cache the message
    const cachedMessage: CachedMessage = {
      id: messageData.id,
      text: messageData.text,
      json: messageData.json,
      contentType: messageData.contentType,
      authorId: messageData.authorId,
      threadId: messageData.threadId,
      published: messageData.published,
      publishedAt: messageData.publishedAt,
      createdAt: messageData.createdAt,
    };

    this.cacheMessage(cachedMessage);

    // Update room state
    if (this.roomState) {
      this.roomState.messageCount++;
      this.roomState.lastActivity = Date.now();
    }

    // Broadcast to all connected clients
    this.broadcastToAll({
      type: 'message',
      data: {
        id: messageData.id,
        text: messageData.text,
        json: messageData.json,
        contentType: messageData.contentType,
        author: {
          id: messageData.authorId,
          name: this.roomState?.users.get(messageData.authorId)?.name || 'Unknown User',
          avatar: this.roomState?.users.get(messageData.authorId)?.avatar
        },
        threadId: messageData.threadId,
        published: messageData.published,
        publishedAt: messageData.publishedAt,
        createdAt: messageData.createdAt,
        edited: messageData.edited,
        deleted: messageData.deleted,
        parentId: messageData.parentId
      },
      timestamp: Date.now(),
      userId: messageData.authorId
    });
  }

  private async broadcastMessageUpdated(messageData: any): Promise<void> {
    // Update in-memory cache only (D1 is source of truth)
    const existingMessage = this.messageCache.get(messageData.id);
    if (existingMessage) {
      const updatedMessage: CachedMessage = {
        ...existingMessage,
        text: messageData.text,
        json: messageData.json,
        contentType: messageData.contentType,
        published: messageData.published,
        publishedAt: messageData.publishedAt,
      };
      this.messageCache.set(messageData.id, updatedMessage);
    }

    // Broadcast update to all connected clients
    this.broadcastToAll({
      type: 'message_updated',
      data: {
        id: messageData.id,
        text: messageData.text,
        json: messageData.json,
        contentType: messageData.contentType,
        threadId: messageData.threadId,
        published: messageData.published,
        publishedAt: messageData.publishedAt,
        edited: messageData.edited,
        deleted: messageData.deleted
      },
      timestamp: Date.now()
    });
  }

  private async broadcastMessageDeleted(data: { messageId: string; threadId: string }): Promise<void> {
    // Remove from in-memory cache only (D1 is source of truth)
    this.messageCache.delete(data.messageId);

    // Broadcast deletion to all connected clients
    this.broadcastToAll({
      type: 'message_deleted',
      data: {
        messageId: data.messageId,
        threadId: data.threadId
      },
      timestamp: Date.now()
    });
  }

  private async broadcastMessagePublished(data: { messageId: string; threadId: string }): Promise<void> {
    this.broadcastToAll({
      type: 'message_published',
      data: {
        messageId: data.messageId,
        threadId: data.threadId
      },
      timestamp: Date.now()
    });
  }

  private async broadcastMessageUnpublished(data: { messageId: string; threadId: string }): Promise<void> {
    this.broadcastToAll({
      type: 'message_unpublished',
      data: {
        messageId: data.messageId,
        threadId: data.threadId
      },
      timestamp: Date.now()
    });
  }

  private async handleNewWebSocket(webSocket: WebSocket, connectionInfo: ConnectionInfo): Promise<void> {
    webSocket.accept();

    // Initialize room state if not exists
    if (!this.roomState) {
      this.roomState = {
        threadId: connectionInfo.threadId,
        users: new Map(),
        lastActivity: Date.now(),
        messageCount: 0,
        typingUsers: new Set()
      };
    }

    // Create user session
    const user: WebSocketUser = {
      id: connectionInfo.userId,
      name: connectionInfo.userName,
      avatar: connectionInfo.userAvatar,
      joinedAt: Date.now(),
      lastSeen: Date.now()
    };

    this.sessions.set(webSocket, user);
    this.roomState.users.set(user.id, user);
    this.roomState.lastActivity = Date.now();

    // Send acknowledgment
    this.sendToSocket(webSocket, {
      type: 'ack',
      data: { 
        message: 'Connected successfully',
        roomId: connectionInfo.threadId,
        userId: user.id
      },
      timestamp: Date.now()
    });

    // Send cached messages
    await this.sendCachedMessages(webSocket);

    // Notify other users about new user
    this.broadcastToOthers(webSocket, {
      type: 'user_joined',
      data: {
        user: {
          id: user.id,
          name: user.name,
          avatar: user.avatar
        }
      },
      timestamp: Date.now()
    });

    // Set up message handlers
    webSocket.addEventListener('message', (event) => {
      this.handleWebSocketMessage(webSocket, event);
    });

    webSocket.addEventListener('close', () => {
      this.handleWebSocketClose(webSocket);
    });

    webSocket.addEventListener('error', () => {
      this.handleWebSocketClose(webSocket);
    });
  }

  private async handleWebSocketMessage(webSocket: WebSocket, event: MessageEvent): Promise<void> {
    try {
      const message: WebSocketMessage = JSON.parse(event.data as string);
      const user = this.sessions.get(webSocket);

      if (!user || !this.roomState) {
        this.sendError(webSocket, 'INVALID_SESSION', 'User session not found');
        return;
      }

      // Update last seen
      user.lastSeen = Date.now();
      this.roomState.lastActivity = Date.now();

      switch (message.type) {
        case 'message':
          await this.handleChatMessage(webSocket, message, user);
          break;

        case 'typing':
          this.handleTypingIndicator(webSocket, message, user, true);
          break;

        case 'stop_typing':
          this.handleTypingIndicator(webSocket, message, user, false);
          break;

        case 'list_messages':
          await this.handleWebSocketMessagesList(webSocket, message);
          break;

        default:
          this.sendError(webSocket, 'UNKNOWN_MESSAGE_TYPE', `Unknown message type: ${message.type}`);
      }
    } catch (error) {
      console.error('Error handling WebSocket message:', error);
      this.sendError(webSocket, 'PARSE_ERROR', 'Failed to parse message');
    }
  }

  private async handleChatMessage(webSocket: WebSocket, message: WebSocketMessage, user: WebSocketUser): Promise<void> {
    try {
      // Basic message validation
      if (!message.data?.text || typeof message.data.text !== 'string') {
        this.sendError(webSocket, 'INVALID_MESSAGE', 'Message text is required');
        return;
      }

      // In a real implementation, you would:
      // 1. Validate message content
      // 2. Save to database via MessageService
      // 3. Apply content filtering/moderation
      // 4. Handle different content types

      // For now, create a simple message object
      const chatMessage: CachedMessage = {
        id: crypto.randomUUID(),
        text: message.data.text.trim(),
        json: message.data.json,
        contentType: message.data.contentType || 'regular',
        authorId: user.id,
        threadId: this.roomState!.threadId,
        published: true,
        publishedAt: Date.now(),
        createdAt: Date.now(),
        tempId: message.tempId
      };

      // Cache the message
      this.cacheMessage(chatMessage);

      // Increment message count
      this.roomState!.messageCount++;

      // Broadcast to all users in room
      const broadcastMessage: WebSocketMessage = {
        id: chatMessage.id,
        type: 'message',
        data: {
          id: chatMessage.id,
          text: chatMessage.text,
          json: chatMessage.json,
          contentType: chatMessage.contentType,
          author: {
            id: user.id,
            name: user.name,
            avatar: user.avatar
          },
          threadId: chatMessage.threadId,
          published: chatMessage.published,
          publishedAt: chatMessage.publishedAt,
          createdAt: chatMessage.createdAt,
          tempId: chatMessage.tempId
        },
        timestamp: Date.now(),
        userId: user.id
      };

      this.broadcastToAll(broadcastMessage);

      // TODO: Persist to database via MessageService
      // const messageService = serviceFactory.makeMessageService();
      // await messageService.create({
      //   text: chatMessage.text,
      //   json: chatMessage.json,
      //   contentType: chatMessage.contentType,
      //   authorId: chatMessage.authorId,
      //   threadId: chatMessage.threadId
      // });

    } catch (error) {
      console.error('Error handling chat message:', error);
      this.sendError(webSocket, 'MESSAGE_ERROR', 'Failed to process message');
    }
  }

  private handleTypingIndicator(webSocket: WebSocket, message: WebSocketMessage, user: WebSocketUser, isTyping: boolean): void {
    if (!this.roomState) return;

    if (isTyping) {
      this.roomState.typingUsers.add(user.id);
    } else {
      this.roomState.typingUsers.delete(user.id);
    }

    // Broadcast typing status to others
    const typingMessage: WebSocketMessage = {
      type: isTyping ? 'typing' : 'stop_typing',
      data: {
        userId: user.id,
        userName: user.name,
        isTyping
      } as TypingData,
      timestamp: Date.now(),
      userId: user.id
    };

    this.broadcastToOthers(webSocket, typingMessage);
  }

  private handleWebSocketClose(webSocket: WebSocket): void {
    const user = this.sessions.get(webSocket);
    if (!user || !this.roomState) return;

    // Remove from sessions and room state
    this.sessions.delete(webSocket);
    this.roomState.users.delete(user.id);
    this.roomState.typingUsers.delete(user.id);

    // Notify other users
    this.broadcastToOthers(webSocket, {
      type: 'user_left',
      data: {
        user: {
          id: user.id,
          name: user.name,
          avatar: user.avatar
        }
      },
      timestamp: Date.now()
    });

    // Clean up room state if no users left
    if (this.roomState.users.size === 0) {
      this.roomState = null;
    }
  }

  private async sendCachedMessages(webSocket: WebSocket): Promise<void> {
    const messages = Array.from(this.messageCache.values())
      .sort((a, b) => a.createdAt - b.createdAt);

    for (const message of messages) {
      const user = this.roomState?.users.get(message.authorId);
      this.sendToSocket(webSocket, {
        id: message.id,
        type: 'message',
        data: {
          id: message.id,
          text: message.text,
          json: message.json,
          contentType: message.contentType,
          author: {
            id: message.authorId,
            name: user?.name || 'Unknown User',
            avatar: user?.avatar
          },
          threadId: message.threadId,
          published: message.published,
          publishedAt: message.publishedAt,
          createdAt: message.createdAt
        },
        timestamp: message.createdAt,
        userId: message.authorId
      });
    }
  }

  private cacheMessage(message: CachedMessage): void {
    // Add to in-memory cache only (D1 is source of truth)
    this.messageCache.set(message.id, message);

    // Cleanup old messages if cache is too large (LRU eviction)
    if (this.messageCache.size > this.MESSAGE_CACHE_SIZE) {
      const oldestKey = Array.from(this.messageCache.keys())[0];
      this.messageCache.delete(oldestKey);
    }

    // TODO: Implement TTL cleanup
  }

  private sendToSocket(webSocket: WebSocket, message: WebSocketMessage): void {
    try {
      if (webSocket.readyState === WebSocket.OPEN) {
        webSocket.send(JSON.stringify(message));
      }
    } catch (error) {
      console.error('Error sending message to socket:', error);
    }
  }

  private broadcastToAll(message: WebSocketMessage): void {
    for (const webSocket of this.sessions.keys()) {
      this.sendToSocket(webSocket, message);
    }
  }

  private broadcastToOthers(excludeSocket: WebSocket, message: WebSocketMessage): void {
    for (const webSocket of this.sessions.keys()) {
      if (webSocket !== excludeSocket) {
        this.sendToSocket(webSocket, message);
      }
    }
  }

  private sendError(webSocket: WebSocket, code: string, message: string, details?: any): void {
    this.sendToSocket(webSocket, {
      type: 'error',
      data: {
        code,
        message,
        details
      } as ErrorData,
      timestamp: Date.now()
    });
  }

  // Cursor encoding/decoding utilities for relay pagination
  private encodeCursor(createdAt: number, id: string): string {
    const cursorData = `${createdAt}:${id}`;
    return btoa(cursorData); // Base64 encode
  }

  private decodeCursor(cursor: string): { createdAt: number; id: string } | null {
    try {
      const decoded = atob(cursor); // Base64 decode
      const [createdAtStr, id] = decoded.split(':');
      const createdAt = parseInt(createdAtStr, 10);

      if (isNaN(createdAt) || !id) {
        return null;
      }

      return { createdAt, id };
    } catch (error) {
      console.error('[MessageRoomDO] Invalid cursor:', error);
      return null;
    }
  }

  private async handleWebSocketMessagesList(webSocket: WebSocket, message: WebSocketMessage): Promise<void> {
    try {
      // Extract pagination parameters from message data
      const { first, after, last, before, orderBy, authorId, contentType, published } = message.data || {};

      // Build query string
      const params = new URLSearchParams();
      if (first) params.set('first', String(first));
      if (after) params.set('after', after);
      if (last) params.set('last', String(last));
      if (before) params.set('before', before);
      if (orderBy) params.set('orderBy', orderBy);
      if (authorId) params.set('authorId', authorId);
      if (contentType) params.set('contentType', contentType);
      if (published !== undefined) params.set('published', String(published));

      // Create URL with params
      const url = new URL(`http://localhost/messages?${params.toString()}`);

      // Get paginated result
      const response = await this.handleMessagesList(url);
      const result = await response.json();

      // Send result back via WebSocket
      this.sendToSocket(webSocket, {
        type: 'messages_list',
        data: result,
        timestamp: Date.now()
      });
    } catch (error) {
      console.error('[MessageRoomDO] Error handling WebSocket messages list:', error);
      this.sendError(webSocket, 'MESSAGES_LIST_ERROR', 'Failed to fetch messages');
    }
  }

  private async handleMessagesList(url: URL): Promise<Response> {
    try {
      // Extract targetId (required for D1 loading)
      const targetId = url.searchParams.get('targetId');

      // Lazy load messages from D1 on first request
      if (!this.messagesLoaded && targetId) {
        await this.loadMessagesForTarget(targetId);
        this.messagesLoaded = true;
      }

      // Extract pagination parameters
      const first = url.searchParams.get('first') ? parseInt(url.searchParams.get('first')!, 10) : undefined;
      const after = url.searchParams.get('after') || undefined;
      const last = url.searchParams.get('last') ? parseInt(url.searchParams.get('last')!, 10) : undefined;
      const before = url.searchParams.get('before') || undefined;
      const orderBy = (url.searchParams.get('orderBy') || 'desc') as 'asc' | 'desc';

      // Extract filters
      const authorId = url.searchParams.get('authorId') || undefined;
      const contentType = url.searchParams.get('contentType') || undefined;
      const published = url.searchParams.get('published') ? url.searchParams.get('published') === 'true' : undefined;

      // Convert cache to array and sort
      let messages = Array.from(this.messageCache.values());

      // Apply filters
      if (authorId) {
        messages = messages.filter(msg => msg.authorId === authorId);
      }
      if (contentType) {
        messages = messages.filter(msg => msg.contentType === contentType);
      }
      if (published !== undefined) {
        messages = messages.filter(msg => msg.published === published);
      }

      // Sort by createdAt
      messages.sort((a, b) => {
        return orderBy === 'asc' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt;
      });

      const totalCount = messages.length;

      // Apply cursor-based pagination
      let startIndex = 0;
      let endIndex = messages.length;

      // Handle 'after' cursor
      if (after) {
        const cursorData = this.decodeCursor(after);
        if (cursorData) {
          const afterIndex = messages.findIndex(
            msg => msg.createdAt === cursorData.createdAt && msg.id === cursorData.id
          );
          if (afterIndex !== -1) {
            startIndex = afterIndex + 1;
          }
        }
      }

      // Handle 'before' cursor
      if (before) {
        const cursorData = this.decodeCursor(before);
        if (cursorData) {
          const beforeIndex = messages.findIndex(
            msg => msg.createdAt === cursorData.createdAt && msg.id === cursorData.id
          );
          if (beforeIndex !== -1) {
            endIndex = beforeIndex;
          }
        }
      }

      // Apply first/last limits
      if (first !== undefined) {
        endIndex = Math.min(startIndex + first, endIndex);
      }
      if (last !== undefined) {
        startIndex = Math.max(endIndex - last, startIndex);
      }

      // Slice the array
      const paginatedMessages = messages.slice(startIndex, endIndex);

      // Build edges
      const edges = paginatedMessages.map(msg => ({
        node: msg,
        cursor: this.encodeCursor(msg.createdAt, msg.id)
      }));

      // Build pageInfo
      const pageInfo = {
        hasNextPage: endIndex < messages.length,
        hasPreviousPage: startIndex > 0,
        startCursor: edges.length > 0 ? edges[0].cursor : null,
        endCursor: edges.length > 0 ? edges[edges.length - 1].cursor : null
      };

      // Build connection
      const connection = {
        edges,
        pageInfo,
        totalCount
      };

      return new Response(JSON.stringify(connection), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    } catch (error) {
      console.error('[MessageRoomDO] Error handling messages list:', error);
      return new Response(JSON.stringify({ error: 'Failed to fetch messages' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  }
}