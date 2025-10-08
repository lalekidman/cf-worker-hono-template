export * from './interfaces';
import { generateId } from '@/shared/utils/helper';
// export * from './entity';
import { makeContentThreadEntity } from './entity';

export class ContentThreadEntity extends makeContentThreadEntity({
  generateId: () => generateId(),
}) {}
