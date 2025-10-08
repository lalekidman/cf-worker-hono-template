export * from './interfaces';
import { generateId } from '@/shared/utils/helper';
import { makeChatRoomEntity } from './entity';

export class ChatRoomEntity extends makeChatRoomEntity({
  generateId: () => generateId(),
}) {}