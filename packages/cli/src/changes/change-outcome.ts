export type FileReport = { path: string, status: 'created' | 'updated' | 'removed' | 'skipped', note?: string }

/** What a command did, or would do in a dry run. */
export type Report = { dryRun: boolean, files: FileReport[], warnings: string[], nextSteps: string[] }

/** What a change did; `failed` when it could not be made as newt makes it, and so the command writes nothing. */
export type ChangeOutcome = Omit<FileReport, 'path'> & { warnings: string[], failed?: true }

export const UP_TO_DATE: ChangeOutcome = { status: 'skipped', note: 'up to date', warnings: [] }

export const UPDATED: ChangeOutcome = { status: 'updated', warnings: [] }

export const CREATED: ChangeOutcome = { status: 'created', warnings: [] }

/** A change that cannot be made on the file as it is, and so stops the command, with what to do by hand. */
export const notAsWritten = (warning: string): ChangeOutcome => ({ status: 'skipped', note: 'not as newt wrote it', failed: true, warnings: [warning] })
