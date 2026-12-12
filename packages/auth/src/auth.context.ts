import { BoundedContext }            from '@newt-js/core/application'
import { ContextBase }               from '@newt-js/core/application'
import type { DataPlace }            from '@newt-js/core/application'
import type { Platform }             from '@newt-js/core/application'
import { sqlite }                    from '@newt-js/core/database/sqlite'
import { smtpEmail }                 from '@newt-js/core/email/smtp'
import { localFiles }                from '@newt-js/core/files/local'
import type { Authenticator }        from '@newt-js/core/http'
import type { ContextToRun }         from '@newt-js/core/http'
import { HttpRouter }                from '@newt-js/core/http'
import type { Site }                 from '@newt-js/core/http'
import { openData }                  from '@newt-js/core/http'
import { join }                      from 'node:path'
// --------------------------------------------------------
import { authenticate }              from './authenticate'
import { ApplicationClient_Module }  from './modules/application-client/application-client.module'
import { Application_Module }        from './modules/application/application.module'
import { OauthAuthorization_Module } from './modules/oauth-authorization/oauth-authorization.module'
import { OauthSigningKey_Module }    from './modules/oauth-signing-key/oauth-signing-key.module'
import { SignInAttempt_Module }      from './modules/sign-in-attempt/sign-in-attempt.module'
import { SignInSession_Module }      from './modules/sign-in-session/sign-in-session.module'
import { UserCredential_Module }     from './modules/user-credential/user-credential.module'
import { UserEmailLink_Module }      from './modules/user-email-link/user-email-link.module'
import { UserPasswordReset_Module }  from './modules/user-password-reset/user-password-reset.module'
import { UserSignUp_Module }         from './modules/user-sign-up/user-sign-up.module'
import { User_Module }               from './modules/user/user.module'

const MIGRATIONS_FOLDER = join(import.meta.dir, 'migrations')

/** auth's own application: the people of whoever uses auth in its process, as studio's panel does. */
const OWN_SLUG = 'auth'

/** Someone of auth's own application, as the context that uses it in its process copies it. */
export type Auth_Person = { id: string, email: string | null, emailVerified: boolean, name: string }

export class Auth_Context extends BoundedContext {

  /** `app`: where its site serves the app with its screens, which the links it sends (login, access) go to. */
  static initialize(
    base: ContextBase,
    router: HttpRouter,
    { app = '/' }: { app?: string } = {},
  ): Auth_Context {
    const application = Application_Module.initialize(base, router, { app })
    const userSignUp = UserSignUp_Module.initialize(base, router, {
      application,
    })
    const userPasswordReset = UserPasswordReset_Module.initialize(base, router, {
      application,
    })
    const user = User_Module.initialize(base, router, {
      application,
      userSignUp,
    })
    const userEmailLink = UserEmailLink_Module.initialize(base, router, {
      application,
      user,
      userPasswordReset,
      userSignUp,
    })
    const applicationClient = ApplicationClient_Module.initialize(base, router, {
      application,
    })
    const userCredential = UserCredential_Module.initialize(base, router, {
      application,
      applicationClient,
      user,
      userEmailLink,
    })
    const signInAttempt = SignInAttempt_Module.initialize(base, router, {
      application,
      user,
      userCredential,
    })
    const signInSession = SignInSession_Module.initialize(base, router, {
      signInAttempt,
      application,
      user,
      userCredential,
    })
    const oauthSigningKey = OauthSigningKey_Module.initialize(base, router)
    const oauthAuthorization = OauthAuthorization_Module.initialize(base, router, {
      application,
      applicationClient,
      oauthSigningKey,
      signInSession,
      user,
      userCredential,
    })
    // this, not Auth_Context: a subclass that opens it through super.open is what it makes.
    return new this(base, {
      application,
      user,
      userCredential,
      signInAttempt,
      signInSession,
      applicationClient,
      userEmailLink,
      oauthSigningKey, oauthAuthorization, userSignUp,
      userPasswordReset,
    })
  }

  private readonly application: Application_Module
  private readonly user: User_Module
  private readonly userCredential: UserCredential_Module
  private readonly signInAttempt: SignInAttempt_Module
  private readonly signInSession: SignInSession_Module
  private readonly applicationClient: ApplicationClient_Module
  private readonly userEmailLink: UserEmailLink_Module
  private readonly oauthSigningKey: OauthSigningKey_Module
  private readonly oauthAuthorization: OauthAuthorization_Module
  private readonly userSignUp: UserSignUp_Module
  private readonly userPasswordReset: UserPasswordReset_Module

  protected constructor(
    base: ContextBase,
    modules: {
      application: Application_Module,
      user: User_Module,
      userCredential: UserCredential_Module,
      signInAttempt: SignInAttempt_Module,
      signInSession: SignInSession_Module,
      applicationClient: ApplicationClient_Module,
      userEmailLink: UserEmailLink_Module,
      oauthSigningKey: OauthSigningKey_Module,
      oauthAuthorization: OauthAuthorization_Module,
      userSignUp: UserSignUp_Module,
      userPasswordReset: UserPasswordReset_Module,
    },
  ) {
    super('auth', base, modules)
    this.application = modules.application
    this.user = modules.user
    this.userCredential = modules.userCredential
    this.signInAttempt = modules.signInAttempt
    this.signInSession = modules.signInSession
    this.applicationClient = modules.applicationClient
    this.userEmailLink = modules.userEmailLink
    this.oauthSigningKey = modules.oauthSigningKey
    this.oauthAuthorization = modules.oauthAuthorization
    this.userSignUp = modules.userSignUp
    this.userPasswordReset = modules.userPasswordReset
  }

  static async open(
    platform: Platform,
    place: DataPlace,
    site: Site,
  ): Promise<ContextToRun & { context: Auth_Context }> {
    const router = new HttpRouter({ prefix: site.api, host: site.host })
    const { database, storage, email } = await openData('auth', {
      database: { adapter: sqlite(), migrations: MIGRATIONS_FOLDER },
      files: localFiles(),
      email: smtpEmail(),
      router,
      place,
    })
    const base = new ContextBase({
      name: 'auth',
      platform,
      database,
      storage,
      email,
    })
    const context = this.initialize(base, router, { app: site.app })
    // Tokens are signed by a key made here, once: signing one never writes.
    await context.oauthSigningKey.ensureActiveKey()
    router.authenticateWith(authenticate(context.signInSession))
    // Its screens are in the apps that mount them, from @newt-js/auth/app: it serves none of its own.
    return { context, router, site }
  }

  /** Who is calling a context that uses auth in its process: the user of the session of auth's own application in its cookie. */
  authenticator(): Authenticator {
    return authenticate(this.signInSession)
  }

  /** Someone of auth's own application, as it is now. */
  async person(userId: string): Promise<Auth_Person> {
    const { id, email, emailVerified, name } = await this.user.get(userId)
    return { id, email, emailVerified, name }
  }

  /**
   * Where the browser of who proved its email goes, as the context that uses auth vouches for it (an invitation's link):
   * made in auth's own application if it was not there, to choose its password when it has none, or else to sign in with
   * it. Either goes on to `returnTo`.
   */
  async entrance({ email, returnTo }: { email: string, returnTo: string }): Promise<{ redirectTo: string }> {
    const [own] = await this.application.find({ slug: OWN_SLUG })
    const user = await this.user.proveEmail({ applicationId: own!.id, email })
    const credentials = await this.userCredential.find({ userId: user.id })
    if (credentials.length === 0) {
      return { redirectTo: (await this.userEmailLink.issue({ userId: user.id, returnTo })).address }
    }
    const signIn = await this.application.signInUrl(OWN_SLUG)
    return { redirectTo: `${signIn}?${new URLSearchParams({ login_hint: email, return_to: returnTo })}` }
  }

}
