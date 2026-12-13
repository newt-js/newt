import type { EmailSender }    from '../../domain/email/email'
import type { StorageOptions } from '../../domain/file-storage/files/storage-options'
import type { Database }       from '../database/database'

/** Where a context keeps its data: 'configured', where its environment says; 'memory', lost on stop, as its tests want. */
export type DataPlace = 'configured' | 'memory'

/** How a context opens its database, `sqlite()` or `postgres()`: given its name, its migrations and where it keeps its data. */
export type DatabaseAdapter = {
  open(context: string, migrations: string, place: DataPlace): Promise<Database>
}

/** A route that serves files: a request in, its answer out. */
type FilesRoute = (request: Request) => Response | Promise<Response>

/** What a files adapter needs of its context's router: its prefix, and adding the public routes that serve the files. */
export type FilesRouter = {
  readonly prefix: string
  /** Where its routes answer from outside, under its prefix. */
  publicUrl(): string
  get(path: string, route: FilesRoute, options: { public: true }): void
  put(path: string, route: FilesRoute, options: { public: true, maxBodyBytes: number }): void
}

/** How a context opens its files, `localFiles()` or `s3Files()`: given its name, its router, and where it keeps its data. */
export type FilesAdapter = {
  open(context: string, at: { router: FilesRouter, place: DataPlace }): Promise<StorageOptions>
}

/** How a context opens what sends its emails, `smtpEmail()`: given its name and where it keeps its data. */
export type EmailAdapter = {
  open(context: string, at: { place: DataPlace }): Promise<EmailSender>
}

/** sales-orders → SALES_ORDERS: how the environment variables of a context start. */
export function envNameOf(context: string): string {
  return context.replaceAll('-', '_').toUpperCase()
}

/** An environment variable the backend cannot start without. */
export function requiredEnv(name: string): string {
  const value = Bun.env[name]
  if (!value) {
    throw new Error(`${name} is not set: see .env.example`)
  }
  return value
}
