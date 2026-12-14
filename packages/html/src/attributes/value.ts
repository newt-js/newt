/**
 * What an attribute takes: text, a number, `true` for the attribute alone, `false`, null or undefined to leave it
 * out, and an object or a list, written as JSON (what `data-signals` reads).
 */
export type AttributeValue = string | number | boolean | null | undefined | Record<string, unknown> | unknown[]
