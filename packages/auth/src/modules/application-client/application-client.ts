import { Entity }                           from '@newt-js/core'
import type { EntityInput }                 from '@newt-js/core'
import type { Resolved }                    from '@newt-js/core'
import { default as crypto }                from 'node:crypto'
import type { z }                           from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO }              from '../application'
import type { ApplicationClientFields }     from './application-client.schema'
import { ApplicationClientPublicSchema }    from './application-client.schema'
import type { ApplicationClientReferences } from './application-client.schema'
import { ApplicationClientSchema }          from './application-client.schema'
import { ApplicationClient_Created }        from './events/application-client-created'
import { ApplicationClient_Deleted }        from './events/application-client-deleted'
import { ApplicationClient_Updated }        from './events/application-client-updated'
import type { RedirectUri }                 from './value-objects/redirect-uri'

export type ApplicationClientRegisterProps = {
  application: ApplicationDTO,
  name: string,
  secretHash: string,
  redirectUris: RedirectUri[],
  postLogoutRedirectUris: RedirectUri[],
  backchannelLogoutUri: RedirectUri | null,
}

/** What of a client can change; what is not given stays as it is. */
export type ApplicationClientUpdateProps = Partial<Pick<z.output<typeof ApplicationClientSchema>, 'name' | 'redirectUris' | 'postLogoutRedirectUris' | 'backchannelLogoutUri'>>

type ApplicationClientRowDTO = Resolved<ApplicationClientFields, ApplicationClientReferences>

export class ApplicationClient
  extends Entity<typeof ApplicationClientSchema, typeof ApplicationClientPublicSchema, ApplicationClientReferences> {

  private constructor(input: EntityInput<Resolved<z.input<typeof ApplicationClientSchema>, ApplicationClientReferences>>, isNew: boolean) {
    super(ApplicationClientSchema, input, isNew, ApplicationClientPublicSchema)
  }

  static fromDTO(row: ApplicationClientRowDTO & { version: number }): ApplicationClient {
    return new ApplicationClient(row, false)
  }

  static register(props: ApplicationClientRegisterProps): ApplicationClient {
    const client = new ApplicationClient(props, true)
    client.trackEvent(new ApplicationClient_Created(client.data))
    return client
  }

  /** Changes what is given; the same as before changes nothing, and nothing is told. */
  update(changes: ApplicationClientUpdateProps): void {
    this.change(Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined)))
    if (this.hasPendingChanges) {
      this.trackEvent(new ApplicationClient_Updated(this.data))
    }
  }

  /** Deleted by an admin: its programs sign no one in any more. */
  delete(): void {
    this.markAsDeleted()
    this.trackEvent(new ApplicationClient_Deleted(this.data))
  }

  /** Whether a secret's hash is this client's, compared in constant time. */
  hasSecret(secretHash: string): boolean {
    const own = Buffer.from(this.data.secretHash)
    const given = Buffer.from(secretHash)
    return own.length === given.length && crypto.timingSafeEqual(own, given)
  }

}
