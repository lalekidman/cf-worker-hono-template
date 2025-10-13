/**
 * Utility for building D1 SQL queries for message retrieval
 * Maps snake_case database columns to camelCase JavaScript properties
 */
export class D1QueryBuilder {
  /**
   * Build a parameterized SQL query to fetch messages from D1
   * @param filters Filter parameters (organizationId, channelId, or id for chatRoom/thread)
   * @param limit Maximum number of messages to fetch
   * @returns SQL query string and parameters array
   */
  static buildMessageListQuery(
    filters: Record<string, string>,
    limit: number
  ): { sql: string; params: any[] } {
    const params: any[] = [];
    const whereClauses: string[] = [];

    // Handle organization-channel composite key
    if (filters.organizationId && filters.channelId) {
      whereClauses.push('organization_id = ?');
      params.push(filters.organizationId);
      whereClauses.push('channel_id = ?');
      params.push(filters.channelId);
    }
    // Handle simple ID (chatRoomId or threadId)
    else if (filters.id) {
      whereClauses.push('(chat_room_id = ? OR thread_id = ?)');
      params.push(filters.id);
      params.push(filters.id);
    }

    // Always filter out deleted messages
    whereClauses.push('deleted = ?');
    params.push(0); // SQLite uses 0 for false

    const whereClause = whereClauses.join(' AND ');

    // Use column aliases to map snake_case to camelCase
    const sql = `
      SELECT
        id,
        content,
        metadata,
        content_type as contentType,
        author_id as authorId,
        thread_id as threadId,
        chat_room_id as chatRoomId,
        published,
        published_at as publishedAt,
        created_at as createdAt
      FROM messages
      WHERE ${whereClause}
      ORDER BY created_at DESC
      LIMIT ?
    `;

    params.push(limit);

    return { sql, params };
  }
}
