import { DomainEventEmitter }                from '@newt-js/core'
import { Module }                            from '@newt-js/core'
import type { Page }                         from '@newt-js/core'
import type { PageRequest }                  from '@newt-js/core'
import { UseCase }                           from '@newt-js/core'
import { currentActor }                      from '@newt-js/core'
import { mapPage }                           from '@newt-js/core'
import type { ContextBase }                  from '@newt-js/core/application'
import type { HttpRouter }                   from '@newt-js/core/http'
// --------------------------------------------------------
import { OwnAccess }                         from './errors/own-access'
import { SetupClosed }                       from './errors/setup-closed'
import { UserHasNoAccess }                   from './errors/user-has-no-access'
import { UserNotFound }                      from './errors/user-not-found'
import { User_AccessGranted }                from './events/user-access-granted'
import { User_AccessRevoked }                from './events/user-access-revoked'
import { User_Created }                      from './events/user-created'
import { User_SignedUp }                     from './events/user-signed-up'
import { User_Updated }                      from './events/user-updated'
import { User }                              from './user'
import type { User_Deps }                    from './user.deps'
import { User_Repository }                   from './user.repository'
import { registerUserRoutes }                from './user.routes'
import type { UserDTO }                      from './user.schema'
import { UserFilter }                        from './user.schema'
import type { UserFilterDTO }                from './user.schema'
import type { UserFirstAdminDTO }            from './user.schema'
import { UserFirstAdminSchema }              from './user.schema'
import type { UserGrantAccessDTO }           from './user.schema'
import { UserGrantAccessSchema }             from './user.schema'
import type { UserProveEmailDTO }            from './user.schema'
import { UserProveEmailSchema }              from './user.schema'
import type { UserRenameDTO }                from './user.schema'
import { UserRenameSchema }                  from './user.schema'
import type { UserSortDTO }                  from './user.schema'
import { ApplicationId }                     from './value-objects/application-id'
import { UserId }                            from './value-objects/user-id'
import { User_SignUp_On_UserSignUp_Created } from './workers/user.sign-up.on.user-sign-up.created'

/** The slug of auth's own application, which its first migration creates. */
const AUTH_SLUG = 'auth'

export class User_Module extends Module {

  static initialize(
    base: ContextBase,
    router: HttpRouter,
    deps: User_Deps,
  ): User_Module {
    const repository = new User_Repository(base, deps)
    const module = new User_Module(base, repository, router, deps)
    return module
  }

  readonly signUpOnUserSignUpCreated = new User_SignUp_On_UserSignUp_Created()

  readonly events = {
    updated: new DomainEventEmitter(this.bus, User_Updated),
    created: new DomainEventEmitter(this.bus, User_Created),
    accessGranted: new DomainEventEmitter(this.bus, User_AccessGranted),
    accessRevoked: new DomainEventEmitter(this.bus, User_AccessRevoked),
    signedUp: new DomainEventEmitter(this.bus, User_SignedUp),
  }

  readonly routes

  private constructor(
    private readonly base: ContextBase,
    private readonly repository: User_Repository,
    router: HttpRouter,
    private readonly deps: User_Deps,
  ) {
    super('user', base, deps)
    this.routes = registerUserRoutes(router, this, deps, base.rateLimits)
  }

  /**
   * An admin lets someone into an application. Its email is unique there: giving access twice is refused, but for whom it
   * was taken from, who is let in again as the same user.
   */
  @UseCase()
  async grantAccess(input: UserGrantAccessDTO): Promise<UserDTO> {
    const { applicationId, email, name } = UserGrantAccessSchema.parse(input)
    const application = await this.deps.application.get(applicationId.value)
    const [revoked] = await this.repository.find({ applicationId, email, revokedAt: { ne: null } }, { limit: 1 })
    revoked?.grantAccessAgain(name)
    const user = revoked ?? User.grantAccess({ application, email, name })
    await this.repository.persist(user)
    return user.toDTO()
  }

  /** An admin takes someone's access to its application away. Its row stays: let in again, it is the same user. */
  @UseCase()
  async revokeAccess(id: string): Promise<void> {
    const [user] = await this.repository.find({ id: new UserId(id) }, { limit: 1 })
    if (!user) {
      throw new UserNotFound()
    }
    if (user.id === currentActor().userId) {
      throw new OwnAccess()
    }
    user.revokeAccess(this.base.clock.now())
    await this.repository.persist(user)
  }

  /** Makes the user of a sign-up, with its id; none when the application already has one with that email. Run when someone signs up. */
  @UseCase()
  async signUp(signUpId: string): Promise<void> {
    const { application, email, name } = await this.deps.userSignUp.get(signUpId)
    const [existing] = await this.repository.find({ applicationId: new ApplicationId(application.id), email }, { limit: 1 })
    if (existing) {
      return
    }
    await this.repository.persist(User.signUp({ id: new UserId(signUpId), application, email, name }))
  }

  /**
   * The user of an email a client of its application vouches for, verified; made if there was none, named after its email
   * until it chooses a name.
   */
  @UseCase()
  async proveEmail(input: UserProveEmailDTO): Promise<UserDTO> {
    const { applicationId, email } = UserProveEmailSchema.parse(input)
    const application = await this.deps.application.get(applicationId.value)
    const [existing] = await this.repository.find({ applicationId, email }, { limit: 1 })
    if (existing?.isRevoked) {
      throw new UserHasNoAccess()
    }
    existing?.verifyEmail()
    const user = existing ?? User.proved({ application, email, name: email.split('@')[0]!.slice(0, 100) })
    await this.repository.persist(user)
    return user.toDTO()
  }

  /** The name a user chose for itself. */
  @UseCase()
  async rename(input: UserRenameDTO): Promise<void> {
    const { id, name } = UserRenameSchema.parse(input)
    const [user] = await this.repository.find({ id }, { limit: 1 })
    if (!user) {
      throw new UserNotFound()
    }
    user.rename(name)
    await this.repository.persist(user)
  }

  /** The user proved the email is its own. Verifying twice changes nothing. */
  @UseCase()
  async verifyEmail(id: string): Promise<void> {
    const [user] = await this.repository.find({ id: new UserId(id) }, { limit: 1 })
    if (!user) {
      throw new UserNotFound()
    }
    user.verifyEmail()
    await this.repository.persist(user)
  }

  /** The setup: the first user of auth, open while auth has none. */
  @UseCase()
  async createFirstAdmin(input: UserFirstAdminDTO): Promise<UserDTO> {
    const { email, name } = UserFirstAdminSchema.parse(input)
    const [auth] = await this.deps.application.find({ slug: AUTH_SLUG })
    const ofAuth = { applicationId: new ApplicationId(auth!.id) }
    const [anyone] = await this.repository.find(ofAuth, { limit: 1 })
    if (anyone) {
      throw new SetupClosed()
    }
    const admin = User.create({ application: auth!, email, name })
    // Two setups at once: the guard lines them up, and the second finds the first and leaves.
    await this.repository.persist(admin, {
      guard: ['auth.user.setup'],
      after: async () => {
        if ((await this.repository.find(ofAuth, { limit: 2 })).length > 1) {
          throw new SetupClosed()
        }
      },
    })
    return admin.toDTO()
  }

  @UseCase()
  async get(id: string): Promise<UserDTO> {
    const [user] = await this.repository.find(
      { id: new UserId(id) },
      { limit: 1 },
    )
    if (!user) {
      throw new UserNotFound()
    }
    return user.toDTO()
  }

  @UseCase()
  async find(
    criteria: UserFilterDTO,
    sort?: UserSortDTO,
  ): Promise<UserDTO[]> {
    const found = await this.repository.find(
      UserFilter.toCriteria(criteria),
      { orderBy: UserFilter.toOrder(sort) },
    )
    return found.map(each => each.toDTO())
  }

  @UseCase()
  async paginate(
    criteria: UserFilterDTO,
    page: PageRequest,
  ): Promise<Page<UserDTO>> {
    const found = await this.repository.paginate(
      UserFilter.toCriteria(criteria),
      page,
      { newestFirst: true },
    )
    return mapPage(found, each => each.toDTO())
  }

}
