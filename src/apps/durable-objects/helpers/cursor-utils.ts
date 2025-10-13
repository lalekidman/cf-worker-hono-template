/**
 * Utility for encoding and decoding relay pagination cursors
 */
export class CursorUtils {
  /**
   * Encode a cursor from timestamp and ID
   * @param createdAt Unix timestamp in milliseconds
   * @param id Message ID
   * @returns Base64-encoded cursor string
   */
  static encode(createdAt: number, id: string): string {
    const cursorData = `${createdAt}:${id}`;
    return btoa(cursorData);
  }

  /**
   * Decode a cursor to extract timestamp and ID
   * @param cursor Base64-encoded cursor string
   * @returns Decoded cursor data or null if invalid
   */
  static decode(cursor: string): { createdAt: number; id: string } | null {
    try {
      const decoded = atob(cursor);
      const [createdAtStr, id] = decoded.split(':');
      const createdAt = parseInt(createdAtStr, 10);

      if (isNaN(createdAt) || !id) {
        return null;
      }

      return { createdAt, id };
    } catch (error) {
      console.error('[CursorUtils] Invalid cursor:', error);
      return null;
    }
  }
}
