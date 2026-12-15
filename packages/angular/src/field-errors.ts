import { ApiError } from './http'

/** What is wrong with a form, by field: '' is the form as a whole. */
export type FieldErrors = Partial<Record<string, string>>

/**
 * Why a form was not taken: each of the API's issues on the field that shows it, as `shown` maps the API's fields to
 * the form's (`{ 'redirectUris.0': 'redirectUri' }`); an issue on a field the form does not show, or the error's
 * message when there are none, on the whole form.
 */
export function fieldErrors(error: unknown, shown: Partial<Record<string, string>> = {}): FieldErrors {
  if (!(error instanceof ApiError) || error.issues.length === 0) {
    return { '': error instanceof Error ? error.message : String(error) }
  }
  const errors: FieldErrors = {}
  for (const issue of error.issues) {
    errors[shown[issue.field] ?? ''] ??= issue.message
  }
  return errors
}
