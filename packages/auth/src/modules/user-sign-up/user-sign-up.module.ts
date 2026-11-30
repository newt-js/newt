import { Module }                    from '@newt-js/core'
import { UseCase }                   from '@newt-js/core'
import { eventsOf }                  from '@newt-js/core'
import type { ContextBase }          from '@newt-js/core/application'
import type { HttpRouter }           from '@newt-js/core/http'
// --------------------------------------------------------
import type { ApplicationDTO }       from '../application'
import { SignUpClosed }              from './errors/sign-up-closed'
import { UserSignUpNotFound }        from './errors/user-sign-up-not-found'
import { UserSignUp_Created }        from './events/user-sign-up-created'
import { UserSignUp }                from './user-sign-up'
import type { UserSignUp_Deps }      from './user-sign-up.deps'
import { UserSignUp_Repository }     from './user-sign-up.repository'
import { registerUserSignUpRoutes }  from './user-sign-up.routes'
import type { UserSignUpDTO }        from './user-sign-up.schema'
import type { UserSignUpRequestDTO } from './user-sign-up.schema'
import { UserSignUpRequestSchema }   from './user-sign-up.schema'
import { UserSignUpId }              from './value-objects/user-sign-up-id'

type SignUpOf = { application: ApplicationDTO, email: string }

/**
 * Signing up to an application. A request is only kept, so that it takes and answers the same whether its email is known
 * or not: `user` makes the user of a new one, and `userEmailLink` writes to it.
 */
export class UserSignUp_Module extends Module {

  static initialize(
    base: ContextBase,
    router: HttpRouter,
    deps: UserSignUp_Deps,
  ): UserSignUp_Module {
    const repository = new UserSignUp_Repository(base, deps)
    const module = new UserSignUp_Module(base, repository, router, deps)
    return module
  }

  readonly events
  readonly routes
  private readonly ofAnEmail

  private constructor(
    base: ContextBase,
    private readonly repository: UserSignUp_Repository,
    router: HttpRouter,
    private readonly deps: UserSignUp_Deps,
  ) {
    super('userSignUp', base.useCaseRunner, deps)
    this.events = eventsOf(base.bus, {
      created: UserSignUp_Created,
    })
    // Each one sends an email: whoever asks, no one gets more than a few.
    this.ofAnEmail = base.rateLimits.define('userSignUp.ofAnEmail', { limit: 3, windowMs: 15 * 60_000 })
    this.routes = registerUserSignUpRoutes(router, this, base.rateLimits)
  }

  /** Someone asks to sign up to the application of a host, if it is open. */
  @UseCase()
  async request(input: UserSignUpRequestDTO): Promise<void> {
    const { host, email, name } = UserSignUpRequestSchema.parse(input)
    const { application } = await this.deps.application.fromHost(host)
    if (!await this.maySignUpWithPassword({ application, email })) {
      throw new SignUpClosed()
    }
    await this.ofAnEmail.take(`${application.id}:${email}`)
    await this.repository.persist(UserSignUp.request({ application, email, name }))
  }

  @UseCase()
  async get(id: string): Promise<UserSignUpDTO> {
    const [signUp] = await this.repository.find({ id: UserSignUpId.from(id) }, { limit: 1 })
    if (!signUp) {
      throw new UserSignUpNotFound()
    }
    return signUp.toDTO()
  }

  /**
   * The one place that says who may sign up with a password. Today, anyone to an open application; an organization whose
   * people sign in another way will say no here, by the domain of the email.
   */
  private async maySignUpWithPassword({ application }: SignUpOf): Promise<boolean> {
    return application.registration === 'open'
  }

}
