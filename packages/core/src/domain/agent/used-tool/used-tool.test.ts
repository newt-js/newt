import { expect }        from 'bun:test'
import { test }          from 'bun:test'
import { z }             from 'zod'
// --------------------------------------------------------
import { ConflictError } from '../../errors/conflict-error/conflict-error'
import { agentTool }     from '../agent-tool/agent-tool'
import { usedTool }      from './used-tool'

class Full extends ConflictError<{ places: number }> {

  readonly code = 'table.full'

  constructor() {
    super('The table is full', { places: 0 })
  }

}

const BOOK = agentTool({
  name: 'book',
  description: 'Books a table.',
  input: z.strictObject({ people: z.number().int().min(1) }),
  run: async ({ people }) => {
    if (people > 8) {
      throw new Full()
    }
    if (people === 7) {
      throw new TypeError('A failure of ours')
    }
    return people === 1 ? undefined : { booked: people }
  },
})

const use = (input: unknown, name = 'book') => usedTool([BOOK], name, input)

test('tells what it gives', async () => {
  expect(await use({ people: 2 })).toEqual({ text: '{"booked":2}', isError: false })
  expect(await use({ people: 1 })).toEqual({ text: 'null', isError: false })
})

test('tells what it refuses, with what there is to know of it', async () => {
  expect(await use({ people: 9 })).toEqual({ text: '{"message":"The table is full","places":0}', isError: true })
})

test('tells which part of an input is not valid, and does not run', async () => {
  const { text, isError } = await use({ people: 0 })

  expect(isError).toBe(true)
  expect(JSON.parse(text)).toMatchObject({ problems: [{ path: 'people' }] })
  expect((await use('two')).isError).toBe(true)
  expect((await use({ people: 2, smoking: true })).isError).toBe(true)
})

test('tells there is no such tool, and which there are', async () => {
  expect(await use({}, 'cancel')).toEqual({ text: '{"message":"There is no tool cancel","tools":["book"]}', isError: true })
})

test('what fails of ours is not told to it', async () => {
  await expect(use({ people: 7 })).rejects.toThrow(TypeError)
})
