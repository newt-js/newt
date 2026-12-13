import type { Clock }              from '../../../domain/clock/clock'
import type { EmailSender }        from '../../../domain/email/email-sender'
import type { StorageOptions }     from '../../../domain/file-storage/files/storage-options'
import type { ConflictRetries }    from '../../../domain/use-case/conflict-retries/conflict-retries'
import type { GuardRule }          from '../../../domain/use-case/guard-rule'
import type { WriteRule }          from '../../../domain/use-case/write-rule'
import type { DataPlace }          from '../../data/data-place/data-place'
import type { DatabaseAdapter }    from '../../data/database-adapter'
import type { EmailAdapter }       from '../../data/email-adapter'
import type { FilesAdapter }       from '../../data/files-adapter'
import type { Database }           from '../../database/database'
import type { RouteOptions }       from '../../http/router/route-options'
import type { Site }               from '../../http/site/site'
import { Platform }                from '../../platform/platform/platform'
import type { WorkerOptionsGiven } from '../../runtime/worker/worker-options'

export type ContextBaseOptions = {
  name: string
  platform: Platform
  database: Database
  clock?: Clock | undefined
  worker?: WorkerOptionsGiven | undefined
  writeRule?: WriteRule | undefined
  guardRule?: GuardRule | undefined
  conflictRetries?: Partial<ConflictRetries> | undefined
  storage?: StorageOptions | undefined
  email?: EmailSender | undefined
  /** Where it answers: its router is at its API, at its host. Without one, at /<name> and /<name>/api, at any host. */
  site?: Site | undefined
  /** Its app, built elsewhere: the folder it was built into, or the address of its dev server. */
  app?: string | undefined
  /** The options of all its routes: CORS, public… */
  routes?: RouteOptions | undefined
}

/**
 * What `ContextBase.open` takes: the options of a context, with its data given by its adapters, opened where `place`
 * says.
 */
export type ContextBaseOpenOptions = Omit<ContextBaseOptions, 'database' | 'storage' | 'email'> & {
  /** Its engine, `sqlite()` or `postgres()`, and the folder of its migrations. */
  database: { adapter: DatabaseAdapter, migrations: string }
  files: FilesAdapter
  /** What sends its emails, `smtpEmail()`, if it sends any. */
  email?: EmailAdapter | undefined
  place: DataPlace
}
