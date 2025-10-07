export * from './interfaces';
import { generateId } from '@/shared/utils/helper';
// export * from './entity';
import { makeMessageEntity } from './entity';
export class MessageEntity extends makeMessageEntity({ 
  generateId,
  sanitizeText: (text: string) => text.trim() // Simple sanitization - can be enhanced
}) {};
