export interface IEntityBaseDependencies<T = string> {
  generateId: (id?: string) => T
}

export interface IEntityBaseProperties<ID = string> {
  id: ID
  
  createdAt: string
  createdBy: string
  updatedAt: string|null
  updatedBy: string|null
  
  _v: number
}
export type IEntityMethodBaseProperties<T> = T & {
  update(user?: string): void
  toObject(): T
}
