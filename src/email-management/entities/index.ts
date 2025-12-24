export * from './interfaces';
export * from './email.entity';

import { generateId } from '@/shared/utils/helper';
import { makeEmailEntity } from './email.entity';

export class EmailEntity extends makeEmailEntity({
  generateId: generateId,
}) {
}