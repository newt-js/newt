import { Module }                                        from '@newt-js/core'
import { UseCase }                                       from '@newt-js/core'
import { eventsOf }                                      from '@newt-js/core'
import type { ContextBase }                              from '@newt-js/core/application'
import type { HttpRouter }                               from '@newt-js/core/http'
// --------------------------------------------------------
import { ApplicationNotFound }                           from '../application'
import { SignInAttemptExpired }                          from '../sign-in-attempt'
import { SignInNotCompleted }                            from './errors/sign-in-not-completed'
import { SignInSession_Created }                         from './events/sign-in-session-created'
import { SignInSession_Updated }                         from './events/sign-in-session-updated'
import { SignInSession }                                 from './sign-in-session'
import type { SignInSession_Deps }                       from './sign-in-session.deps'
import { SignInSession_Repository }                      from './sign-in-session.repository'
import { registerSignInSessionRoutes }                   from './sign-in-session.routes'
import { sentCookieOf }                                  from './sign-in-session.routes'
import { sessionCookieOf }                               from './sign-in-session.routes'
import type { SignInSessionActorOfDTO }                  from './sign-in-session.schema'
import { SignInSessionActorOfSchema }                    from './sign-in-session.schema'
import type { SignInSessionCurrentDTO }                  from './sign-in-session.schema'
import { SignInSessionCurrentSchema }                    from './sign-in-session.schema'
import type { SignInSessionDTO }                         from './sign-in-session.schema'
import type { SignInSessionEndCurrentDTO }               from './sign-in-session.schema'
import { SignInSessionEndCurrentSchema }                 from './sign-in-session.schema'
import type { SignInSessionEndOfDTO }                    from './sign-in-session.schema'
import { SignInSessionEndOfSchema }                      from './sign-in-session.schema'
import type { SignInSessionOpenDTO }                     from './sign-in-session.schema'
import { SignInSessionOpenSchema }                       from './sign-in-session.schema'
import type { SignInSessionOpenedDTO }                   from './sign-in-session.schema'
import { SignInSessionTokenSchema }                      from './sign-in-session.schema'
import { SignInAttemptId }                               from './value-objects/sign-in-attempt-id'
import { SignInStep }                                    from './value-objects/sign-in-step'
import { SignInSession_EndOf_On_UserCredential_Updated } from './workers/sign-in-session.end-of.on.user-credential.updated'
import { SignInSession_EndOf_On_User_AccessRevoked }     from './workers/sign-in-session.end-of.on.user.access-revoked'

/** auth's own application: its console is at a host of no other. */
const AUTH_SLUG = 'auth'

/** Only the hash of a token is kept: a leaked table opens no session. */
function hashOf(token: string): string {
  return new Bun.CryptoHasher('sha256').update(token).digest('hex')
}

/** The sessions of those who signed in: opened by a completed attempt, read back by its cookie. */
export class SignInSession_Module extends Module {

  static initialize(base: ContextBase, router: HttpRouter, deps: SignInSession_Deps): SignInSession_Module {
    const repository = new SignInSession_Repository(base, deps)
    const module = new SignInSession_Module(base, repository, router, deps)
    return module
  }

  readonly endOfOnUserCredentialUpdated = new SignInSession_EndOf_On_UserCredential_Updated()
  readonly endOfOnUserAccessRevoked = new SignInSession_EndOf_On_User_AccessRevoked()

  readonly events
  readonly routes

  private constructor(
    private readonly base: ContextBase,
    private readonly repository: SignInSession_Repository,
    router: HttpRouter,
    private readonly deps: SignInSession_Deps,
  ) {
    super('signInSession', base.useCaseRunner, deps)
    this.events = eventsOf(base.bus, {
      updated: SignInSession_Updated,
      created: SignInSession_Created,
    })
    this.routes = registerSignInSessionRoutes(router, this, base.rateLimits)
  }

  /** Opens the session of a completed attempt, once: the token it gives back is never seen again. */
  @UseCase()
  async open(input: SignInSessionOpenDTO): Promise<SignInSessionOpenedDTO> {
    const { attemptId } = SignInSessionOpenSchema.parse(input)
    const attempt = await this.deps.signInAttempt.get(attemptId)
    if (attempt.completedAt === null || attempt.user?.revokedAt !== null) {
      throw new SignInNotCompleted()
    }
    const now = this.base.clock.now()
    if (now >= new Date(attempt.expiresAt)) {
      throw new SignInAttemptExpired()
    }
    const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')
    const session = SignInSession.open({
      application: attempt.application,
      user: attempt.user!,
      attemptId: SignInAttemptId.from(attempt.id),
      amr: attempt.doneSteps.map(step => SignInStep.from(step)),
      tokenHash: hashOf(token),
      now,
    })
    await this.repository.persist(session)
    return { session: session.toDTO(), token }
  }

  /** The application whose subdomain a request came to; auth's own at a host of none, as its console is. */
  @UseCase()
  async applicationSlugAt(host: string): Promise<string> {
    try {
      return (await this.deps.application.fromHost(host)).application.slug
    } catch (error) {
      if (!(error instanceof ApplicationNotFound)) {
        throw error
      }
      return AUTH_SLUG
    }
  }

  /** The session in the cookie of an application, among a request's cookies, while it lives; otherwise none. */
  @UseCase()
  async current(input: SignInSessionCurrentDTO): Promise<SignInSessionDTO | null> {
    const { cookies, applicationSlug } = SignInSessionCurrentSchema.parse(input)
    const token = cookies[sentCookieOf(applicationSlug)]
    return token === undefined ? null : (await this.aliveSession({ token, applicationSlug }))?.toDTO() ?? null
  }

  /** Who a token is of, while its session lives and is of that application; otherwise no one. */
  @UseCase()
  async actorOf(input: SignInSessionActorOfDTO): Promise<{ userId: string } | null> {
    const session = await this.aliveSession(input)
    return session ? { userId: session.userId } : null
  }

  /**
   * Ends the session in the cookie of an application, among a request's cookies, if it lives and is of that user.
   * Gives the name of the cookie to clear when it ended one: the cookie is this module's to name.
   */
  @UseCase()
  async endCurrent(input: SignInSessionEndCurrentDTO): Promise<{ endedCookie: string | null }> {
    const { cookies, applicationSlug, userId } = SignInSessionEndCurrentSchema.parse(input)
    const token = cookies[sentCookieOf(applicationSlug)]
    const session = token === undefined ? undefined : await this.aliveSession({ token, applicationSlug })
    if (session?.userId !== userId) {
      return { endedCookie: null }
    }
    session.end(this.base.clock.now())
    await this.repository.persist(session)
    return { endedCookie: sessionCookieOf(applicationSlug) }
  }

  /** Ends the session of a token, if it lives: signing out twice, or with no session, does nothing. */
  @UseCase()
  async end(token: string): Promise<void> {
    const parsed = SignInSessionTokenSchema.safeParse(token)
    if (!parsed.success) {
      return
    }
    const [session] = await this.repository.find({ tokenHash: hashOf(parsed.data) }, { limit: 1 })
    const now = this.base.clock.now()
    if (session?.isAlive(now)) {
      session.end(now)
      await this.repository.persist(session)
    }
  }

  /** Ends the sessions a user had. Run when its password changes, so who had the one before is out, and when its access is taken away. */
  @UseCase()
  async endOf(input: SignInSessionEndOfDTO): Promise<void> {
    const { userId, openedUntil } = SignInSessionEndOfSchema.parse(input)
    const now = this.base.clock.now()
    const alive = await this.repository.find({ userId, endedAt: null, createdAt: { lte: openedUntil }, expiresAt: { gt: now.toISOString() } })
    for (const session of alive) {
      session.end(now)
    }
    await this.repository.persist(alive)
  }

  private async aliveSession(input: SignInSessionActorOfDTO): Promise<SignInSession | undefined> {
    // A cookie no session could have, a forged one too long: no one, never an error.
    const parsed = SignInSessionActorOfSchema.safeParse(input)
    if (!parsed.success) {
      return undefined
    }
    const { token, applicationSlug } = parsed.data
    const [session] = await this.repository.find({ tokenHash: hashOf(token) }, { limit: 1 })
    const alive = session?.isAlive(this.base.clock.now()) && session.application.slug === applicationSlug && session.toDTO().user.revokedAt === null
    return alive ? session : undefined
  }

}
