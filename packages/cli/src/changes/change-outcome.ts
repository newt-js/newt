export type FileReport = { path: string, status: 'created' | 'updated' | 'removed' | 'skipped', note?: string }

export type Report = { dryRun: boolean, files: FileReport[], warnings: string[], nextSteps: string[] }

export type ChangeOutcome = Omit<FileReport, 'path'> & { warnings: string[], failed?: true }

export const UP_TO_DATE: ChangeOutcome = { status: 'skipped', note: 'up to date', warnings: [] }

export const UPDATED: ChangeOutcome = { status: 'updated', warnings: [] }

export const CREATED: ChangeOutcome = { status: 'created', warnings: [] }

export const notAsWritten = (warning: string): ChangeOutcome => ({ status: 'skipped', note: 'not as newt wrote it', failed: true, warnings: [warning] })
