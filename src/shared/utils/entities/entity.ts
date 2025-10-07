import { IEntityBaseDependencies, IEntityBaseProperties } from "./interfaces";

export const makeBaseEntity = <ID = string>(
  {
    generateId
  }: IEntityBaseDependencies<ID>
) => (
  class BaseEntity implements IEntityBaseProperties<ID> {
    public id: ID;

    public createdAt: string;
    public createdBy: string;

    public updatedAt: string|null;
    public updatedBy: string|null = null;

    public _v: number = 0;
    
    constructor (data?: Partial<IEntityBaseProperties<ID>>) {
      this.id = data?.id || generateId()
      this._v = data?._v || 0;
      this.createdAt = data?.createdAt || new Date().toISOString();
      this.createdBy = data?.createdBy || 'system'
      this.updatedAt = data?.updatedAt || null
      this.updatedBy = data?.updatedBy || null
    }

    /**
     * Update the entity
     */
    public update (user: string|null = 'system') {
      this.updatedAt = new Date().toISOString();
      this._v++;
      if (user) {
        this.updatedBy = user;
      }
    }
  
    public toObject (): IEntityBaseProperties<ID> {
      return {
        id: this.id,
        _v: this._v,
        createdAt: this.createdAt,
        createdBy: this.createdBy,
        updatedAt: this.updatedAt,
        updatedBy: this.updatedBy,
      }
    }
  }
)