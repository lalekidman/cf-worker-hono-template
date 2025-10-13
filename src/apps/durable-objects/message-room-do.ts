import { DurableObject } from 'cloudflare:workers';
import {
  WebSocketUser,
  WebSocketMessage,
  RoomState,
  CachedMessage,
  ConnectionInfo,
  TypingData,
  ErrorData,
  UserMessageStatus,
  IMessage
} from './interfaces/websocket.interface';
import { TargetIdParser } from './helpers/target-id-parser';
import { D1QueryBuilder } from './helpers/d1-query-builder';
import { RelayPaginator } from './helpers/relay-paginator';

export class MessageRoomDO extends DurableObject<Cloudflare.Env> {
  private sessions: Map<WebSocket, WebSocketUser> = new Map();
  private roomState: RoomState | null = null;
  private messageCache: Map<string, IMessage> = new Map();
  private userMessageStatus: Map<string, UserMessageStatus> = new Map(); // Watermark-style message status tracking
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
      // Parse targetId using helper
      const filters = TargetIdParser.parse(targetId);

      // Build D1 query using helper
      const query = D1QueryBuilder.buildMessageListQuery(filters, this.MESSAGE_CACHE_SIZE);
      const result = await this.env.DB.prepare(query.sql)
        .bind(...query.params)
        .all();

      if (result.results) {
        // Convert D1 results to CachedMessage format
        for (const row of result.results) {
          try {
            row.content = JSON.parse(row.content as string);
          } catch (error) {
            // else do nothing, probably it's just a text.
          }
          // @ts-expect-error
          this.messageCache.set(row.id, row);
        }
        console.log(`[MessageRoomDO] Loaded ${result.results.length} messages from D1 for target ${targetId}`);
      }
    } catch (error) {
      console.error('[MessageRoomDO] Error loading messages from D1:', error);
      // Continue execution with empty cache
    }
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

    if (url.pathname === '/status' && request.method === 'GET') {
      return this.handleGetAllStatuses();
    }

    if (url.pathname.startsWith('/status/') && request.method === 'GET') {
      const userId = url.pathname.split('/status/')[1];
      return this.handleGetUserStatus(userId);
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

  private async broadcastMessageCreated(messageData: IMessage): Promise<void> {

    this.cacheMessage(messageData);

    // Update room state
    if (this.roomState) {
      this.roomState.messageCount++;
      this.roomState.lastActivity = Date.now();
    }

    // Broadcast to all connected clients
    this.broadcastToAll({
      type: 'message',
      data: {
        ...messageData,
        author: {
          id: messageData.authorId,
          name: this.roomState?.users.get(messageData.authorId)?.name || 'Unknown User',
          avatar: this.roomState?.users.get(messageData.authorId)?.avatar
        },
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
        edited: messageData.edited,
        published: messageData.published,
        publishedAt: messageData.publishedAt,
        deleted: messageData.deleted,
        deletedAt: messageData.deletedAt,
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

  private async broadcastMessageDeleted(data: IMessage): Promise<void> {
    // Remove from in-memory cache only (D1 is source of truth)
    this.messageCache.delete(data.id);

    // Broadcast deletion to all connected clients
    this.broadcastToAll({
      type: 'message_deleted',
      data,
      timestamp: Date.now()
    });
  }

  private async broadcastMessagePublished(data: IMessage): Promise<void> {
    this.broadcastToAll({
      type: 'message_published',
      data,
      timestamp: Date.now()
    });
  }

  private async broadcastMessageUnpublished(data: IMessage): Promise<void> {
    this.broadcastToAll({
      type: 'message_unpublished',
      data,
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

        case 'mark_as_read':
          this.handleMarkAsRead(webSocket, message, user);
          break;

        case 'mark_as_delivered':
          this.handleMarkAsDelivered(webSocket, message, user);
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
      // if (!message.data?.content || typeof message.data.content !== 'string') {
      //   this.sendError(webSocket, 'INVALID_MESSAGE', 'Message text is required');
      //   return;
      // }

      // In a real implementation, you would:
      // 1. Validate message content
      // 2. Save to database via MessageService
      // 3. Apply content filtering/moderation
      // 4. Handle different content types

      // For now, create a simple message object

      // Cache the message
      this.cacheMessage(message.data);

      // Increment message count
      this.roomState!.messageCount++;

      const {
        data
      } = message || {}
      // Broadcast to all users in room
      // const broadcastMessage: WebSocketMessage = {
      const broadcastMessage: any = {
        id: data.id,
        type: 'message',
        data: {
          ...data,
          author: {
            id: user.id,
            name: user.name,
            avatar: user.avatar
          }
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

  private handleMarkAsRead(webSocket: WebSocket, message: WebSocketMessage, user: WebSocketUser): void {
    try {
      const timestamp = message.data?.timestamp;

      if (!timestamp || typeof timestamp !== 'number') {
        this.sendError(webSocket, 'INVALID_TIMESTAMP', 'Valid timestamp is required');
        return;
      }

      // Update user's lastRead watermark
      const status = this.userMessageStatus.get(user.id) || {};
      status.lastRead = Math.max(status.lastRead || 0, timestamp);
      this.userMessageStatus.set(user.id, status);

      // Send acknowledgment back to user
      this.sendToSocket(webSocket, {
        type: 'message_status_updated',
        data: {
          userId: user.id,
          lastRead: status.lastRead,
          lastDelivered: status.lastDelivered
        },
        timestamp: Date.now()
      });

      console.log(`[MessageRoomDO] User ${user.id} marked messages as read up to ${timestamp}`);
    } catch (error) {
      console.error('Error handling mark_as_read:', error);
      this.sendError(webSocket, 'MARK_READ_ERROR', 'Failed to mark messages as read');
    }
  }

  private handleMarkAsDelivered(webSocket: WebSocket, message: WebSocketMessage, user: WebSocketUser): void {
    try {
      const timestamp = message.data?.timestamp;

      if (!timestamp || typeof timestamp !== 'number') {
        this.sendError(webSocket, 'INVALID_TIMESTAMP', 'Valid timestamp is required');
        return;
      }

      // Update user's lastDelivered watermark
      const status = this.userMessageStatus.get(user.id) || {};
      status.lastDelivered = Math.max(status.lastDelivered || 0, timestamp);
      this.userMessageStatus.set(user.id, status);

      // Send acknowledgment back to user
      this.sendToSocket(webSocket, {
        type: 'message_status_updated',
        data: {
          userId: user.id,
          lastRead: status.lastRead,
          lastDelivered: status.lastDelivered
        },
        timestamp: Date.now()
      });

      console.log(`[MessageRoomDO] User ${user.id} marked messages as delivered up to ${timestamp}`);
    } catch (error) {
      console.error('Error handling mark_as_delivered:', error);
      this.sendError(webSocket, 'MARK_DELIVERED_ERROR', 'Failed to mark messages as delivered');
    }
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
          ...message,
          author: {
            id: message.authorId,
            name: user?.name || 'Unknown User',
            avatar: user?.avatar
          },
        },
        timestamp: new Date(message.createdAt).getTime(),
        userId: message.authorId
      });
    }
  }

  private cacheMessage(message: IMessage): void {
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

        // Track delivery if this is a message with createdAt timestamp
        if (message.type === 'message' && message.data?.createdAt) {
          const user = this.sessions.get(webSocket);
          if (user) {
            const status = this.userMessageStatus.get(user.id) || {};
            status.lastDelivered = Math.max(
              status.lastDelivered || 0,
              message.data.createdAt
            );
            this.userMessageStatus.set(user.id, status);
          }
        }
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
      const paginationArgs = {
        first: url.searchParams.get('first') ? parseInt(url.searchParams.get('first')!, 10) : undefined,
        after: url.searchParams.get('after') || undefined,
        last: url.searchParams.get('last') ? parseInt(url.searchParams.get('last')!, 10) : undefined,
        before: url.searchParams.get('before') || undefined,
        orderBy: (url.searchParams.get('orderBy') || 'desc') as 'asc' | 'desc'
      };

      // Extract filters
      const filters = {
        authorId: url.searchParams.get('authorId') || undefined,
        contentType: url.searchParams.get('contentType') || undefined,
        published: url.searchParams.get('published') ? url.searchParams.get('published') === 'true' : undefined
      };

      // Get messages from cache
      const messages = Array.from(this.messageCache.values());

      // Use RelayPaginator helper to handle pagination
      const connection = RelayPaginator.paginate(messages, paginationArgs, filters);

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

  private handleGetAllStatuses(): Response {
    try {
      // Convert Map to plain object for JSON serialization
      const statuses: Record<string, UserMessageStatus> = {};
      for (const [userId, status] of this.userMessageStatus.entries()) {
        statuses[userId] = status;
      }

      return new Response(JSON.stringify({
        statuses,
        totalUsers: this.userMessageStatus.size
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    } catch (error) {
      console.error('[MessageRoomDO] Error handling get all statuses:', error);
      return new Response(JSON.stringify({ error: 'Failed to fetch statuses' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  }

  private handleGetUserStatus(userId: string): Response {
    try {
      if (!userId) {
        return new Response(JSON.stringify({ error: 'User ID is required' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' }
        });
      }

      const status = this.userMessageStatus.get(userId);

      if (!status) {
        return new Response(JSON.stringify({
          userId,
          status: null,
          message: 'No status found for this user'
        }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' }
        });
      }

      return new Response(JSON.stringify({
        userId,
        status
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    } catch (error) {
      console.error('[MessageRoomDO] Error handling get user status:', error);
      return new Response(JSON.stringify({ error: 'Failed to fetch user status' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  }
}