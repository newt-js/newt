import { describe }    from 'bun:test'
import { expect }      from 'bun:test'
import { test }        from 'bun:test'
// --------------------------------------------------------
import { on }          from './on'
import { onIntersect } from './on'

describe('on', () => {
  test('names the event alone when there are no modifiers', () => {
    expect(on('click', '$open = true')).toEqual({ 'data-on:click': '$open = true' })
  })

  test('writes a modifier that takes a time with a dot, and one that does not alone', () => {
    expect(on('input', "@get('/rows')", { debounce: '300ms', prevent: true }))
      .toEqual({ 'data-on:input__debounce.300ms__prevent': "@get('/rows')" })
  })

  test('writes the modifiers in one order, whatever the order they are given in', () => {
    expect(Object.keys(on('keydown', 'x', { window: true, once: true }))).toEqual(['data-on:keydown__once__window'])
  })

  test('leaves out a modifier that is false', () => {
    expect(on('click', 'x', { prevent: false })).toEqual({ 'data-on:click': 'x' })
  })
})

test('onIntersect runs as its element comes into view, once unless told otherwise', () => {
  expect(onIntersect("@get('/rows')")).toEqual({ 'data-on-intersect__once': "@get('/rows')" })
  expect(onIntersect('$seen = true', { once: false })).toEqual({ 'data-on-intersect': '$seen = true' })
})
