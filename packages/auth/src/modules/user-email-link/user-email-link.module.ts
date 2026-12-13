import { DomainEventEmitter }                                        from '@newt-js/core'
import { Module }                                                    from '@newt-js/core'
import { UseCase }                                                   from '@newt-js/core'
import type { ContextBase }                                          from '@newt-js/core/application'
// --------------------------------------------------------
import type { UserDTO }                                              from '../user'
import { UserHasNoAccess }                                           from '../user'
import { UserEmailLinkId }                                           from './attributes/user-email-link-id'
import { UserEmailLinkPurpose }                                      from './attributes/user-email-link-purpose'
import { UserId }                                                    from './attributes/user-id'
import { AccessAlreadyRedeemed }                                     from './errors/access-already-redeemed'
import { InvalidUserEmailLink }                                      from './errors/invalid-user-email-link'
import { UserEmailLink_Created }                                     from './events/user-email-link-created'
import { UserEmailLink_Updated }                                     from './events/user-email-link-updated'
import { UserEmailLink }                                             from './user-email-link'
import type { UserEmailLinkDTO }                                     from './user-email-link.contract'
import { UserEmailLinkIssueInput }                                   from './user-email-link.contract'
import type { UserEmailLinkIssueOutput }                             from './user-email-link.contract'
import { UserEmailLinkRedeemableInput }                              from './user-email-link.contract'
import { UserEmailLinkResendAccessInput }                            from './user-email-link.contract'
import type { UserEmailLink_Deps }                                   from './user-email-link.deps'
import { UserEmailLink_Repository }                                  from './user-email-link.repository'
import { registerUserEmailLinkRoutes }                               from './user-email-link.routes'
import { UserEmailLink_AnswerRepeatedSignUp_On_UserSignUp_Created }  from './workers/user-email-link.answer-repeated-sign-up.on.user-sign-up.created'
import { UserEmailLink_SendAccessEmail_On_User_AccessGranted }       from './workers/user-email-link.send-access-email.on.user.access-granted'
import { UserEmailLink_SendResetEmail_On_UserPasswordReset_Created } from './workers/user-email-link.send-reset-email.on.user-password-reset.created'
import { UserEmailLink_SendSignUpEmail_On_User_SignedUp }            from './workers/user-email-link.send-sign-up-email.on.user.signed-up'

/** An email with a link to set a password. Never what someone typed to sign up: an email goes to whoever they wrote. */
type LinkEmail = { subject: string, text: (link: string) => string }

const NOT_YOU = 'If it was not you, ignore this email.'

function accessEmail(application: string): LinkEmail {
  return {
    subject: `You have access to ${application}`,
    text: link => `Set your password to sign in to ${application}: ${link}`,
  }
}

function signUpEmail(application: string): LinkEmail {
  return {
    subject: `Finish creating your account in ${application}`,
    text: link => `Set your password to finish creating your account in ${application}: ${link}\n\n${NOT_YOU}`,
  }
}

function resetEmail(application: string): LinkEmail {
  return {
    subject: `Choose a new password for ${application}`,
    text: link => `Choose a new password to sign in to ${application}: ${link}\n\nThe link works for one hour. ${NOT_YOU}`,
  }
}

function accountExistsEmail(application: string, signIn: string): { subject: string, text: string } {
  return {
    subject: `You already have an account in ${application}`,
    text: `You asked to create an account in ${application}, and you already have one. Sign in: ${signIn}\n\n${NOT_YOU}`,
  }
}

type LinkToSend = { user: UserDTO, purpose: UserEmailLinkPurpose, email: LinkEmail, earlier?: UserEmailLink[] }

/** A token too long to guess. */
function newToken(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')
}

/** Links sent by email that work once and expire. */
export class UserEmailLink_Module extends Module {

  static initialize(
    base: ContextBase,
    deps: UserEmailLink_Deps,
  ): UserEmailLink_Module {
    const repository = new UserEmailLink_Repository(base, deps)
    const module = new UserEmailLink_Module(base, repository, deps)
    return module
  }

  readonly sendAccessEmailOnUserAccessGranted = new UserEmailLink_SendAccessEmail_On_User_AccessGranted()
  readonly sendSignUpEmailOnUserSignedUp = new UserEmailLink_SendSignUpEmail_On_User_SignedUp()
  readonly answerRepeatedSignUpOnUserSignUpCreated = new UserEmailLink_AnswerRepeatedSignUp_On_UserSignUp_Created()
  readonly sendResetEmailOnUserPasswordResetCreated = new UserEmailLink_SendResetEmail_On_UserPasswordReset_Created()

  readonly events = {
    updated: new DomainEventEmitter(this.bus, UserEmailLink_Updated),
    created: new DomainEventEmitter(this.bus, UserEmailLink_Created),
  }

  readonly routes

  private constructor(
    private readonly base: ContextBase,
    private readonly repository: UserEmailLink_Repository,
    private readonly deps: UserEmailLink_Deps,
  ) {
    super('userEmailLink', base, deps)
    this.routes = registerUserEmailLinkRoutes(base.router, this)
  }

  /** Tells someone given access, by email, with the link to set its password; one from before it was revoked is spent. Run when access is granted. */
  @UseCase()
  async sendAccessEmail(userId: string): Promise<void> {
    const user = await this.deps.user.get(userId)
    const earlier = await this.linksOf(userId, UserEmailLinkPurpose.access)
    await this.sendLink({ user, purpose: UserEmailLinkPurpose.access, email: accessEmail(user.application.name), earlier })
  }

  /** Writes to someone who signed up, with the link to set its password. Run when a sign-up makes a user. */
  @UseCase()
  async sendSignUpEmail(userId: string): Promise<void> {
    const user = await this.deps.user.get(userId)
    await this.sendLink({ user, purpose: UserEmailLinkPurpose.access, email: signUpEmail(user.application.name) })
  }

  /**
   * Answers a sign-up with the email of a user there was: with a new link if it never set its password, or telling that
   * it has an account. The user the sign-up makes, which has its id, has its own email. Run when someone signs up.
   */
  @UseCase()
  async answerRepeatedSignUp(signUpId: string): Promise<void> {
    const { application, email } = await this.deps.userSignUp.get(signUpId)
    const [user] = await this.deps.user.find({ applicationId: application.id, email })
    if (!user || user.id === signUpId || user.revokedAt !== null) {
      return
    }
    if (user.emailVerified) {
      const signIn = await this.deps.application.signInUrl(application.slug)
      await this.base.email.send({ to: email, from: { name: application.name }, ...accountExistsEmail(application.name, signIn) })
      return
    }
    const earlier = await this.linksOf(user.id, UserEmailLinkPurpose.access)
    await this.sendLink({ user, purpose: UserEmailLinkPurpose.access, email: signUpEmail(application.name), earlier })
  }

  /**
   * Writes to who asked to reset its password, with the link to choose a new one, which is its first if it never set any.
   * To no one, when its email is of no user with access. Run when someone asks.
   */
  @UseCase()
  async sendResetEmail(passwordResetId: string): Promise<void> {
    const { application, email } = await this.deps.userPasswordReset.get(passwordResetId)
    const [user] = await this.deps.user.find({ applicationId: application.id, email })
    if (!user) {
      return
    }
    const earlier = await this.linksOf(user.id, UserEmailLinkPurpose.reset)
    await this.sendLink({ user, purpose: UserEmailLinkPurpose.reset, email: resetEmail(application.name), earlier })
  }

  /**
   * An admin sends a new access email to someone whose link expired or never arrived: the links sent before stop working.
   * Once the user proved its email with one, it has its password, and there is nothing to resend.
   */
  @UseCase()
  async resendAccess(input: UserEmailLinkResendAccessInput): Promise<void> {
    const { userId } = UserEmailLinkResendAccessInput.parse(input)
    const user = await this.deps.user.get(userId.value)
    if (user.revokedAt !== null) {
      throw new UserHasNoAccess()
    }
    if (user.emailVerified) {
      throw new AccessAlreadyRedeemed()
    }
    const earlier = await this.linksOf(userId.value, UserEmailLinkPurpose.access)
    await this.sendLink({ user, purpose: UserEmailLinkPurpose.access, email: accessEmail(user.application.name), earlier })
  }

  /**
   * An access link for who proved its email already, with no email: whoever asked for it sends its browser there. Its page
   * asks for a name too, and goes on to `returnTo`. The links sent before stop working.
   */
  @UseCase()
  async issue(input: UserEmailLinkIssueInput): Promise<UserEmailLinkIssueOutput> {
    const { userId, returnTo } = UserEmailLinkIssueInput.parse(input)
    const user = await this.deps.user.get(userId.value)
    const now = this.base.clock.now()
    const earlier = await this.linksOf(userId.value, UserEmailLinkPurpose.access)
    for (const each of earlier) {
      each.use(now)
    }
    const token = newToken()
    const link = UserEmailLink.create({ user, purpose: UserEmailLinkPurpose.access, tokenHash: this.hashOf(token), now })
    await this.repository.persist([link, ...earlier])
    const page = await this.deps.application.accessUrl(user.application.slug)
    // The token and the email go in the fragment, which browsers never send to a server.
    return { address: `${page}?${new URLSearchParams({ new: '1', return_to: returnTo })}#${new URLSearchParams({ token, email: user.email! })}` }
  }

  private async linksOf(userId: string, purpose: UserEmailLinkPurpose): Promise<UserEmailLink[]> {
    return this.repository.find({ userId: new UserId(userId), purpose, usedAt: null })
  }

  /** A new link, sent by email; `earlier` links of the user are spent with it. Whose access was taken away gets none. */
  private async sendLink({ user, purpose, email, earlier = [] }: LinkToSend): Promise<void> {
    if (user.revokedAt !== null) {
      return
    }
    const now = this.base.clock.now()
    for (const each of earlier) {
      each.use(now)
    }
    const token = newToken()
    const link = UserEmailLink.create({ user, purpose, tokenHash: this.hashOf(token), now })
    // The token goes in the fragment, which browsers never send to a server.
    const page = await this.deps.application.accessUrl(user.application.slug)
    // Sent before the link is saved: a worker's first save takes its event as received, so a send that failed
    // after it would never be retried. A save that fails after sending is retried with a new link; the sent one never works.
    await this.base.email.send({
      to: user.email!,
      // Each application signs its own emails.
      from: { name: user.application.name },
      subject: email.subject,
      text: email.text(`${page}#token=${token}`),
    })
    await this.repository.persist([link, ...earlier])
  }

  /** The link of a token while it works: for one of those purposes, unused, in time, and of a user with access. Any other token, `InvalidUserEmailLink`. */
  @UseCase()
  async redeemable(input: UserEmailLinkRedeemableInput): Promise<UserEmailLinkDTO> {
    const parsed = UserEmailLinkRedeemableInput.safeParse(input)
    const [link] = parsed.success
      ? await this.repository.find({ tokenHash: this.hashOf(parsed.data.token), purpose: { in: parsed.data.purposes } }, { limit: 1 })
      : []
    const dto = link?.isUsable(this.base.clock.now()) ? link.toDTO() : undefined
    if (dto?.user.revokedAt !== null) {
      throw new InvalidUserEmailLink()
    }
    return dto
  }

  /** Spends a link once what it was for is done. */
  @UseCase()
  async markUsed(id: string): Promise<void> {
    const [link] = await this.repository.find({ id: new UserEmailLinkId(id) }, { limit: 1 })
    if (link) {
      link.use(this.base.clock.now())
      await this.repository.persist(link)
    }
  }

  /** A token too long to guess needs no slow hash: SHA-256, as the tokens of sessions. */
  private hashOf(token: string): string {
    return new Bun.CryptoHasher('sha256').update(token).digest('hex')
  }

}
