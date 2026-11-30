import { Module }                          from '@newt-js/core'
import { UseCase }                         from '@newt-js/core'
import { eventsOf }                        from '@newt-js/core'
import type { ContextBase }                from '@newt-js/core/application'
import type { HttpRouter }                 from '@newt-js/core/http'
// --------------------------------------------------------
import { UserPasswordResetNotFound }       from './errors/user-password-reset-not-found'
import { UserPasswordReset_Created }       from './events/user-password-reset-created'
import { UserPasswordReset }               from './user-password-reset'
import type { UserPasswordReset_Deps }     from './user-password-reset.deps'
import { UserPasswordReset_Repository }    from './user-password-reset.repository'
import { registerUserPasswordResetRoutes } from './user-password-reset.routes'
import type { UserPasswordResetCreateDTO } from './user-password-reset.schema'
import { UserPasswordResetCreateSchema }   from './user-password-reset.schema'
import type { UserPasswordResetDTO }       from './user-password-reset.schema'
import { UserPasswordResetId }             from './value-objects/user-password-reset-id'

/** Lost passwords. A reset is only kept, so that it takes and answers the same whether its email is known or not: `userEmailLink` writes to its user. */
export class UserPasswordReset_Module extends Module {

  static initialize(
    base: ContextBase,
    router: HttpRouter,
    deps: UserPasswordReset_Deps,
  ): UserPasswordReset_Module {
    const repository = new UserPasswordReset_Repository(base, deps)
    const module = new UserPasswordReset_Module(base, repository, router, deps)
    return module
  }

  readonly events
  readonly routes
  private readonly ofAnEmail

  private constructor(
    base: ContextBase,
    private readonly repository: UserPasswordReset_Repository,
    router: HttpRouter,
    private readonly deps: UserPasswordReset_Deps,
  ) {
    super('userPasswordReset', base.useCaseRunner, deps)
    this.events = eventsOf(base.bus, {
      created: UserPasswordReset_Created,
    })
    // Each one sends an email: whoever asks, no one gets more than a few.
    this.ofAnEmail = base.rateLimits.define('userPasswordReset.ofAnEmail', { limit: 3, windowMs: 15 * 60_000 })
    this.routes = registerUserPasswordResetRoutes(router, this, base.rateLimits)
  }

  /** Someone asks to choose a new password in the application of a host. */
  @UseCase()
  async create(input: UserPasswordResetCreateDTO): Promise<void> {
    const { host, email } = UserPasswordResetCreateSchema.parse(input)
    const { application } = await this.deps.application.fromHost(host)
    await this.ofAnEmail.take(`${application.id}:${email}`)
    await this.repository.persist(UserPasswordReset.create({ application, email }))
  }

  @UseCase()
  async get(id: string): Promise<UserPasswordResetDTO> {
    const [reset] = await this.repository.find({ id: UserPasswordResetId.from(id) }, { limit: 1 })
    if (!reset) {
      throw new UserPasswordResetNotFound()
    }
    return reset.toDTO()
  }

}
