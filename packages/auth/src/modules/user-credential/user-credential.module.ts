import { DomainEventEmitter }                          from '@newt-js/core'
import { DuplicateValue }                              from '@newt-js/core'
import { Flow }                                        from '@newt-js/core'
import { Module }                                      from '@newt-js/core'
import type { Step }                                   from '@newt-js/core'
import { UseCase }                                     from '@newt-js/core'
import type { ContextBase }                            from '@newt-js/core/application'
import type { HttpRouter }                             from '@newt-js/core/http'
// --------------------------------------------------------
import { InvalidUserEmailLink }                        from '../user-email-link'
import { InvalidReturnTo }                             from './errors/invalid-return-to'
import { SetupClosed }                                 from './errors/setup-closed'
import { UnknownClient }                               from './errors/unknown-client'
import { UserCredential_Created }                      from './events/user-credential-created'
import { UserCredential_Deleted }                      from './events/user-credential-deleted'
import { UserCredential_SetFromEmailLink }             from './events/user-credential-set-from-email-link'
import { UserCredential_Updated }                      from './events/user-credential-updated'
import { UserCredential }                              from './user-credential'
import type { UserCredential_Deps }                    from './user-credential.deps'
import { UserCredential_Repository }                   from './user-credential.repository'
import { registerUserCredentialRoutes }                from './user-credential.routes'
import type { UserCredentialDTO }                      from './user-credential.schema'
import type { UserCredentialDeleteDTO }                from './user-credential.schema'
import { UserCredentialDeleteSchema }                  from './user-credential.schema'
import type { UserCredentialEntranceDTO }              from './user-credential.schema'
import type { UserCredentialEntranceGivenDTO }         from './user-credential.schema'
import { UserCredentialEntranceSchema }                from './user-credential.schema'
import { UserCredentialFilter }                        from './user-credential.schema'
import type { UserCredentialFilterDTO }                from './user-credential.schema'
import type { UserCredentialFirstPasswordDTO }         from './user-credential.schema'
import type { UserCredentialFromEmailLinkDTO }         from './user-credential.schema'
import { UserCredentialFromEmailLinkSchema }           from './user-credential.schema'
import type { UserCredentialPasswordDTO }              from './user-credential.schema'
import { UserCredentialPasswordSchema }                from './user-credential.schema'
import type { UserCredentialSetupDTO }                 from './user-credential.schema'
import type { UserCredentialVerifyDTO }                from './user-credential.schema'
import { UserCredentialVerifySchema }                  from './user-credential.schema'
import { UserCredentialKind }                          from './value-objects/user-credential-kind'
import { UserEmailLinkId }                             from './value-objects/user-email-link-id'
import { UserId }                                      from './value-objects/user-id'
import { UserCredential_Delete_On_User_AccessRevoked } from './workers/user-credential.delete.on.user.access-revoked'

/** A hash no password matches: checked when there is no credential, as slow. */
const NO_PASSWORD = Bun.password.hash(crypto.randomUUID())

/** The slug of auth's own application: its users are its admins. */
const AUTH_SLUG = 'auth'

/** How users prove who they are. Only the setup reaches it by a route; sign-in, from within. */
export class UserCredential_Module extends Module {

  static initialize(
    base: ContextBase,
    router: HttpRouter,
    deps: UserCredential_Deps,
  ): UserCredential_Module {
    const repository = new UserCredential_Repository(base, deps)
    const module = new UserCredential_Module(base, repository, router, deps)
    return module
  }

  readonly deleteOnUserAccessRevoked = new UserCredential_Delete_On_User_AccessRevoked()

  readonly events = {
    updated: new DomainEventEmitter(this.bus, UserCredential_Updated),
    created: new DomainEventEmitter(this.bus, UserCredential_Created),
    deleted: new DomainEventEmitter(this.bus, UserCredential_Deleted),
    setFromEmailLink: new DomainEventEmitter(this.bus, UserCredential_SetFromEmailLink),
  }

  readonly routes

  private constructor(
    base: ContextBase,
    private readonly repository: UserCredential_Repository,
    private readonly router: HttpRouter,
    private readonly deps: UserCredential_Deps,
  ) {
    super('userCredential', base, deps)
    this.routes = registerUserCredentialRoutes(router, this, deps, base.rateLimits)
  }

  /** Sets the user's password, or changes the one it has. */
  @UseCase()
  async setPassword(input: UserCredentialPasswordDTO): Promise<void> {
    const { userId, password } = UserCredentialPasswordSchema.parse(input)
    const user = await this.deps.user.get(userId.value)
    const secretHash = await Bun.password.hash(password)
    const [current] = await this.repository.find(
      { userId, kind: UserCredentialKind.password },
      { limit: 1 },
    )
    if (current) {
      current.changeSecret(secretHash)
    }
    const credential = current
      ?? UserCredential.password({ user, secretHash })
    await this.repository.persist(credential)
  }

  /**
   * Where the setup is, so that it can be taken up again: an admin that has no password yet is shown, as the setup's
   * first step showed it, to whoever comes first, as the setup itself is open to.
   */
  @UseCase()
  async setupStep(): Promise<UserCredentialSetupDTO> {
    const [auth] = await this.deps.application.find({ slug: AUTH_SLUG })
    const admins = await this.deps.user.find({ applicationId: auth!.id })
    const signIn = await this.deps.application.signInUrl(AUTH_SLUG)
    const [first] = admins
    if (!first) {
      return { step: 'admin', signIn }
    }
    const ofAdmins = { userId: { in: admins.map(each => new UserId(each.id)) } }
    const [withPassword] = await this.repository.find(ofAdmins, { limit: 1 })
    return withPassword ? { step: 'done', signIn } : { step: 'password', admin: first, signIn }
  }

  /** The setup's second step: the first admin's password, while none of auth has one. */
  @UseCase()
  async setFirstAdminPassword(input: UserCredentialPasswordDTO): Promise<void> {
    const { userId, password } = UserCredentialPasswordSchema.parse(input)
    const user = await this.deps.user.get(userId.value)
    if (user.application.slug !== AUTH_SLUG) {
      throw new SetupClosed()
    }
    const admins = await this.deps.user.find({
      applicationId: user.application.id,
    })
    const ofAdmins = { userId: { in: admins.map(each => new UserId(each.id)) } }
    const [withPassword] = await this.repository.find(ofAdmins, { limit: 1 })
    if (withPassword) {
      throw new SetupClosed()
    }
    const secretHash = await Bun.password.hash(password)
    // Two passwords at once: the guard lines them up, and the second finds the first and leaves.
    await this.repository.persist(UserCredential.password({ user, secretHash }), {
      guard: ['auth.userCredential.setup'],
      after: async () => {
        if ((await this.repository.find(ofAdmins, { limit: 2 })).length > 1) {
          throw new SetupClosed()
        }
      },
    })
  }

  /**
   * The password of someone with a link sent by email. Of an access link, its first one; of a reset link, the one that takes
   * the place of the one lost. Each works once: a first password finds no other, and a new one none changed since its link.
   */
  @UseCase()
  async setPasswordFromEmailLink(input: UserCredentialFromEmailLinkDTO): Promise<UserCredentialFirstPasswordDTO> {
    const { token, password, name } = UserCredentialFromEmailLinkSchema.parse(input)
    const link = await this.deps.userEmailLink.redeemable({ token, purposes: ['access', 'reset'] })
    const secretHash = await Bun.password.hash(password)
    const userId = new UserId(link.user.id)
    const emailLinkId = new UserEmailLinkId(link.id)
    const [current] = await this.repository.find({ userId, kind: UserCredentialKind.password }, { limit: 1 })
    if (current && (link.purpose !== 'reset' || current.hasChangedSince(link.createdAt))) {
      throw new InvalidUserEmailLink()
    }
    current?.changeSecretFromEmailLink({ secretHash, emailLinkId })
    try {
      await this.repository.persist(current ?? UserCredential.passwordFromEmailLink({ user: link.user, secretHash, emailLinkId }), {
        defer: [this.flow(this.settleEmailLink, { emailLinkId: emailLinkId.value, userId: userId.value })],
      })
    } catch (error) {
      throw error instanceof DuplicateValue ? new InvalidUserEmailLink() : error
    }
    return { user: link.user, name: name ?? null }
  }

  /**
   * Where the browser of someone goes on, as a client of its application asks, vouching for its email: to `returnTo`, to sign
   * in, when it has a password, which no one else's word replaces; else it chooses one first.
   */
  @UseCase()
  async entrance(input: UserCredentialEntranceDTO): Promise<UserCredentialEntranceGivenDTO> {
    const { host, clientId, clientSecret, email, returnTo } = UserCredentialEntranceSchema.parse(input)
    const { application, url } = await this.deps.application.fromHost(host)
    const client = await this.deps.applicationClient.verifySecret({ clientId, secret: clientSecret })
    if (client?.application.id !== application.id) {
      throw new UnknownClient()
    }
    if (!returnTo.startsWith(`${url}${this.router.prefix}/oauth-authorizations/authorize?`)) {
      throw new InvalidReturnTo()
    }
    const [user] = await this.deps.user.find({ applicationId: application.id, email })
    const [credential] = user ? await this.repository.find({ userId: new UserId(user.id) }, { limit: 1 }) : []
    return { application, email, returnTo, needsPassword: credential === undefined }
  }

  /** Once a password is set from a link, the link is spent, and the email it was sent to is the user's. */
  @Flow()
  private async settleEmailLink(step: Step, { emailLinkId, userId }: { emailLinkId: string, userId: string }): Promise<void> {
    await step('link', () => this.deps.userEmailLink.markUsed(emailLinkId))
    await step('email', () => this.deps.user.verifyEmail(userId))
  }

  /** Deletes the credentials a user had. Run when its access is taken away: let in again, it sets another password. */
  @UseCase()
  async delete(input: UserCredentialDeleteDTO): Promise<void> {
    const { userId, setUntil } = UserCredentialDeleteSchema.parse(input)
    const credentials = await this.repository.find({ userId, updatedAt: { lte: setUntil } })
    for (const credential of credentials) {
      credential.delete()
    }
    await this.repository.persist(credentials)
  }

  @UseCase()
  async find(criteria: UserCredentialFilterDTO = {}): Promise<UserCredentialDTO[]> {
    const credentials = await this.repository.find(UserCredentialFilter.toCriteria(criteria))
    return credentials.map(credential => credential.toDTO())
  }

  /** Whether the password is the user's: false too for a user without one. */
  @UseCase()
  async verify(input: UserCredentialVerifyDTO): Promise<boolean> {
    const { userId, password } = UserCredentialVerifySchema.parse(input)
    const [credential] = await this.repository.find(
      { userId, kind: UserCredentialKind.password },
      { limit: 1 },
    )
    const hash = credential?.secretHash ?? await NO_PASSWORD
    const matches = await Bun.password.verify(password, hash)
    return matches && credential !== undefined
  }

}
