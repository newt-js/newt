import { describe }    from 'bun:test'
import { expect }      from 'bun:test'
import { test }        from 'bun:test'
// --------------------------------------------------------
import { fieldErrors } from './field-errors'
import { ApiError }    from './http'

const invalid = (...issues: { field: string, message: string }[]) => new ApiError(400, 'The input is not valid', 'validation', issues)

describe('fieldErrors', () => {
  test('puts each issue on the field that shows it, as `shown` maps them', () => {
    const error = invalid({ field: 'name', message: 'Required' }, { field: 'redirectUris.0', message: 'Not a URL' })

    expect(fieldErrors(error, { 'name': 'name', 'redirectUris.0': 'redirectUri' })).toEqual({ name: 'Required', redirectUri: 'Not a URL' })
  })

  test('puts an issue on a field the form does not show on the whole form, the first one of each field', () => {
    const error = invalid({ field: 'slug', message: 'Taken' }, { field: 'name', message: 'Required' }, { field: 'name', message: 'Too short' })

    expect(fieldErrors(error, { name: 'name' })).toEqual({ '': 'Taken', 'name': 'Required' })
  })

  test("puts the error's message on the whole form when it has no issues", () => {
    expect(fieldErrors(new ApiError(409, 'The email is in use', 'user.email_taken'))).toEqual({ '': 'The email is in use' })
    expect(fieldErrors(new Error('Failed to fetch'))).toEqual({ '': 'Failed to fetch' })
    expect(fieldErrors('down')).toEqual({ '': 'down' })
  })
})
