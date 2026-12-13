import { describe }                   from 'bun:test'
import { expect }                     from 'bun:test'
import { test }                       from 'bun:test'
import { z }                          from 'zod'
// --------------------------------------------------------
import { DeletedEntityNotChangeable } from './entity-error'
import { EntityAlreadyDeleted }       from './entity-error'
import { EntityError }                from './entity-error'
import { EventWithoutChange }         from './entity-error'
import { InvalidEntity }              from './entity-error'
import { NewEntityNotDeletable }      from './entity-error'
import { SaveRolledBack }             from './entity-error'
import { UnknownEntityField }         from './entity-error'

class Broken extends EntityError {}

describe('EntityError', () => {
  test('is a programming error named after its class', () => {
    const error = new Broken('it broke')

    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('Broken')
    expect(error.message).toBe('it broke')
  })
})

describe('DeletedEntityNotChangeable', () => {
  test('says a deleted entity cannot change', () => {
    const error = new DeletedEntityNotChangeable()

    expect(error).toBeInstanceOf(EntityError)
    expect(error.message).toBe('Cannot change a deleted entity')
  })
})

describe('EntityAlreadyDeleted', () => {
  test('says it was deleted already', () => {
    const error = new EntityAlreadyDeleted()

    expect(error).toBeInstanceOf(EntityError)
    expect(error.message).toBe('Entity is already deleted')
  })
})

describe('EventWithoutChange', () => {
  test('names the entity and the events it tells without a change', () => {
    const error = new EventWithoutChange('Card', 'c1', ['card.moved'])

    expect(error).toBeInstanceOf(EntityError)
    expect(error.message).toContain('Card c1 tells card.moved but has nothing to save')
  })
})

describe('NewEntityNotDeletable', () => {
  test('says one never saved cannot be deleted', () => {
    const error = new NewEntityNotDeletable()

    expect(error).toBeInstanceOf(EntityError)
    expect(error.message).toBe('Cannot delete an entity that was never persisted')
  })
})

describe('SaveRolledBack', () => {
  test('says which entity to read again', () => {
    const error = new SaveRolledBack('Card', 'c1')

    expect(error).toBeInstanceOf(EntityError)
    expect(error.message).toBe('Card c1 was in a save that rolled back: read it again, and save that one')
  })
})

describe('UnknownEntityField', () => {
  test('names the field, and why it cannot change when told', () => {
    expect(new UnknownEntityField('color')).toBeInstanceOf(EntityError)
    expect(new UnknownEntityField('color').message).toBe("Unknown field 'color' for this entity")
    expect(new UnknownEntityField('createdAt', 'the framework keeps it').message).toBe("Field 'createdAt' cannot be changed: the framework keeps it")
  })
})

describe('InvalidEntity', () => {
  test('names each field that fails, and keeps zod error as its cause', () => {
    const parsed = z.object({ title: z.string(), tags: z.array(z.string()) }).safeParse({ title: 1, tags: [2] })
    const error = new InvalidEntity('Card', 'c1', parsed.error!)

    expect(error).toBeInstanceOf(EntityError)
    expect(error.message).toStartWith('Card c1 does not pass its schema: title: ')
    expect(error.message).toContain('; tags.0: ')
    expect(error.cause).toBe(parsed.error)
  })
})
