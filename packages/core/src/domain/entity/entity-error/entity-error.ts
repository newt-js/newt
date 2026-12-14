import { z } from 'zod'

/** A programming error of an entity, named after its class. */
export abstract class EntityError extends Error {
  constructor(message: string) {
    super(message)
    this.name = new.target.name
  }
}

export class DeletedEntityNotChangeable extends EntityError {
  constructor() {
    super('Cannot change a deleted entity')
  }
}

export class EntityAlreadyDeleted extends EntityError {
  constructor() {
    super('Entity is already deleted')
  }
}

export class EventWithoutChange extends EntityError {
  constructor(entity: string, id: string, events: string[]) {
    super(`${entity} ${id} tells ${events.join(', ')} but has nothing to save: change what it tells of (a field that says it happened, a status or a date) along with it, or do not track it`)
  }
}

export class NewEntityNotDeletable extends EntityError {
  constructor() {
    super('Cannot delete an entity that was never persisted')
  }
}

export class SaveRolledBack extends EntityError {
  constructor(entity: string, id: string) {
    super(`${entity} ${id} was in a save that rolled back: read it again, and save that one`)
  }
}

export class UnknownEntityField extends EntityError {
  constructor(field: string, reason?: string) {
    super(reason ? `Field '${field}' cannot be changed: ${reason}` : `Unknown field '${field}' for this entity`)
  }
}

export class InvalidEntity extends EntityError {
  constructor(entity: string, id: string, error: z.ZodError, field?: string) {
    const where = (path: PropertyKey[]) => [field, ...path].filter(each => each !== undefined).map(String).join('.') || '(root)'
    super(`${entity} ${id} does not pass its schema: ${error.issues.map(issue => `${where(issue.path)}: ${issue.message}`).join('; ')}`)
    this.cause = error
  }
}
