import { IEntityBaseProperties, IEntityMethodBaseProperties } from "../entities";
import { IBaseRepository } from "@/shared/interfaces/base.repository.interface";


export abstract class BaseService<T extends IEntityBaseProperties, Entity extends IEntityMethodBaseProperties<T>> {
  protected abstract readonly serviceRepository: IBaseRepository<T>
  constructor (
    private readonly entity: new (params?: Partial<Record<any, any>>) => Entity
  ) {}

  async deleteById(
    id: string
  ): Promise<boolean> {
    const result = this.serviceRepository.deleteById(id);
    return result;
  }

  async findById(
    id: string
  ): Promise<Entity | null> {
    const result = await this.serviceRepository.findById(id);
    return result ? new this.entity(result) : null;
  }
  /**
   * 
   * @param id 
   * @returns 
   */
  async findByIdStrict(
    id: string
  ): Promise<Entity | null> {
    const result = await this.findById(id);
    if (!result) {
      throw new Error("No user settings found.");
    }
    return result;
  }

  protected isNotEmpty (data: Record<any, any>) {
    return !!Object.keys(data).length;
  }

  protected toEntity (data: Partial<T>|null): Entity|null {
    return data ? new this.entity(data) : null;
  }
  protected getFieldsToUpdate (entity: Entity, input: Partial<T>): Partial<Record<keyof T, any>> {
    return Object.keys(input).filter((k) => k in input && k in entity)
      .reduce((fields, k) => ({
        ...fields,
        // @ts-expect-error
        [k]: entity[k]
      }), {});
  }
}