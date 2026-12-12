import { DomainEventEmitter }                    from '@newt-js/core'
import { Module }                                from '@newt-js/core'
import type { Page }                             from '@newt-js/core'
import type { PageRequest }                      from '@newt-js/core'
import { UseCase }                               from '@newt-js/core'
import { mapPage }                               from '@newt-js/core'
import type { ContextBase }                      from '@newt-js/core/application'
import type { HttpRouter }                       from '@newt-js/core/http'
// --------------------------------------------------------
import { ApplicationClient }                     from './application-client'
import type { ApplicationClient_Deps }           from './application-client.deps'
import { ApplicationClient_Repository }          from './application-client.repository'
import { registerApplicationClientRoutes }       from './application-client.routes'
import type { ApplicationClientDTO }             from './application-client.schema'
import { ApplicationClientFilter }               from './application-client.schema'
import type { ApplicationClientFilterDTO }       from './application-client.schema'
import type { ApplicationClientRegisterDTO }     from './application-client.schema'
import { ApplicationClientRegisterSchema }       from './application-client.schema'
import type { ApplicationClientRegisteredDTO }   from './application-client.schema'
import type { ApplicationClientSortDTO }         from './application-client.schema'
import type { ApplicationClientUpdateDTO }       from './application-client.schema'
import { ApplicationClientUpdateSchema }         from './application-client.schema'
import type { ApplicationClientVerifySecretDTO } from './application-client.schema'
import { ApplicationClientVerifySecretSchema }   from './application-client.schema'
import { ApplicationClientNotFound }             from './errors/application-client-not-found'
import { ApplicationClient_Created }             from './events/application-client-created'
import { ApplicationClient_Deleted }             from './events/application-client-deleted'
import { ApplicationClient_Updated }             from './events/application-client-updated'
import { ApplicationClientId }                   from './value-objects/application-client-id'

/** A secret too long to guess needs no slow hash: SHA-256, as the tokens of sessions. */
function hashOf(secret: string): string {
  return new Bun.CryptoHasher('sha256').update(secret).digest('hex')
}

/** The programs that sign people in to an application. Its routes are the admin's. */
export class ApplicationClient_Module extends Module {

  static initialize(
    base: ContextBase,
    router: HttpRouter,
    deps: ApplicationClient_Deps,
  ): ApplicationClient_Module {
    const repository = new ApplicationClient_Repository(base, deps)
    const module = new ApplicationClient_Module(base, repository, router, deps)
    return module
  }

  readonly events = {
    created: new DomainEventEmitter(this.bus, ApplicationClient_Created),
    deleted: new DomainEventEmitter(this.bus, ApplicationClient_Deleted),
    updated: new DomainEventEmitter(this.bus, ApplicationClient_Updated),
  }

  readonly routes

  private constructor(
    base: ContextBase,
    private readonly repository: ApplicationClient_Repository,
    router: HttpRouter,
    private readonly deps: ApplicationClient_Deps,
  ) {
    super('applicationClient', base, deps)
    this.routes = registerApplicationClientRoutes(router, this)
  }

  /** A client of an application with a new secret, seen only in what this returns. */
  @UseCase()
  async register(input: ApplicationClientRegisterDTO): Promise<ApplicationClientRegisteredDTO> {
    const { applicationId, postLogoutRedirectUris = [], backchannelLogoutUri = null, ...props } = ApplicationClientRegisterSchema.parse(input)
    const application = await this.deps.application.get(applicationId.value)
    const secret = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')
    const client = ApplicationClient.register({ application, postLogoutRedirectUris, backchannelLogoutUri, secretHash: hashOf(secret), ...props })
    await this.repository.persist(client)
    return { client: client.toDTO(), secret }
  }

  @UseCase()
  async get(id: string): Promise<ApplicationClientDTO> {
    const [client] = await this.repository.find({ id: new ApplicationClientId(id) }, { limit: 1 })
    if (!client) {
      throw new ApplicationClientNotFound()
    }
    return client.toDTO()
  }

  /** Changes its name or its addresses; its secret stays. */
  @UseCase()
  async update(input: ApplicationClientUpdateDTO): Promise<ApplicationClientDTO> {
    const { id, ...changes } = ApplicationClientUpdateSchema.parse(input)
    const [client] = await this.repository.find({ id }, { limit: 1 })
    if (!client) {
      throw new ApplicationClientNotFound()
    }
    client.update(changes)
    await this.repository.persist(client)
    return client.toDTO()
  }

  /** Deleted for good: its secret is refused, it authorizes no one, and the tokens given to it are worth nothing. */
  @UseCase()
  async delete(id: string): Promise<void> {
    const [client] = await this.repository.find({ id: new ApplicationClientId(id) }, { limit: 1 })
    if (!client) {
      throw new ApplicationClientNotFound()
    }
    client.delete()
    await this.repository.persist(client)
  }

  @UseCase()
  async find(criteria: ApplicationClientFilterDTO, sort?: ApplicationClientSortDTO): Promise<ApplicationClientDTO[]> {
    const found = await this.repository.find(ApplicationClientFilter.toCriteria(criteria), { orderBy: ApplicationClientFilter.toOrder(sort) })
    return found.map(each => each.toDTO())
  }

  @UseCase()
  async paginate(criteria: ApplicationClientFilterDTO, page: PageRequest): Promise<Page<ApplicationClientDTO>> {
    const found = await this.repository.paginate(ApplicationClientFilter.toCriteria(criteria), page, { newestFirst: true })
    return mapPage(found, each => each.toDTO())
  }

  /** The client of an id, when the secret is its own; otherwise none, whichever was wrong. */
  @UseCase()
  async verifySecret(input: ApplicationClientVerifySecretDTO): Promise<ApplicationClientDTO | null> {
    const parsed = ApplicationClientVerifySecretSchema.safeParse(input)
    if (!parsed.success) {
      return null
    }
    const [client] = await this.repository.find({ id: parsed.data.clientId }, { limit: 1 })
    return client?.hasSecret(hashOf(parsed.data.secret)) ? client.toDTO() : null
  }

}
