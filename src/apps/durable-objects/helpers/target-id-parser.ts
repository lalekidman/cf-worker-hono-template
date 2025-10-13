/**
 * Utility for parsing target IDs into filter parameters
 * Handles composite keys like "organization-channel::orgId::channelId"
 * and simple IDs like chatRoomId or threadId
 */
export class TargetIdParser {
  /**
   * Parse a target ID into filter parameters for D1 queries
   * @param targetId Composite or simple target ID
   * @returns Filter object with parsed fields
   */
  static parse(targetId: string): Record<string, string> {
    // Parse composite keys: location::organizationId::channelId
    // Example: "organization-channel::123e4567::789abcdef"
    if (targetId.includes('::')) {
      const [location, organizationId, channelId] = targetId.split('::');
      return { organizationId, channelId, location };
    }
    // Assume it's either chatRoomId or threadId
    const [location, id] = targetId.split('::');
    // We'll try both in the query
    return { location, id };
  }
}
