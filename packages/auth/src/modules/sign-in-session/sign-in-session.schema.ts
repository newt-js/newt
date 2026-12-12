import type { DTO }            from '@newt-js/core'
import type { Resolved }       from '@newt-js/core'
import { z }                   from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO } from '../application'
import type { UserDTO }        from '../user'
import { ApplicationId }       from './value-objects/application-id'
import { SignInAttemptId }     from './value-objects/sign-in-attempt-id'
import { SignInSessionId }     from './value-objects/sign-in-session-id'
import { SignInStep }          from './value-objects/sign-in-step'
import { UserId }              from './value-objects/user-id'

/** Who signed in to an application, and how. Its token is only ever kept hashed. */
export const SignInSessionSchema = z.object({
  id: SignInSessionId.schema(),
  applicationId: ApplicationId.schema(),
  userId: UserId.schema(),
  attemptId: SignInAttemptId.schema(),
  amr: z.array(SignInStep.schema()),
  tokenHash: z.string(),
  expiresAt: z.string(),
  endedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

/** What a session shows: never its token's hash, nor the attempt it only keeps to open once. */
export const SignInSessionPublicSchema = SignInSessionSchema.omit({
  tokenHash: true,
  attemptId: true,
})

/** The completed attempt a session is opened from. */
export const SignInSessionOpenSchema = z.object({
  attemptId: SignInAttemptId.schema(),
})

/** The token of a session's cookie, as the browser sends it. */
export const SignInSessionTokenSchema = z.string().max(100)

/** Who is calling, by the token of its cookie, and to which application it signed in. */
export const SignInSessionActorOfSchema = z.object({
  token: SignInSessionTokenSchema,
  applicationSlug: z.string(),
})

/** A request's cookies, among which the session of an application, by its cookie. */
export const SignInSessionCurrentSchema = z.object({
  cookies: z.record(z.string(), z.string()),
  applicationSlug: z.string(),
})

/** The session to end among a request's cookies, and the user it must be of. */
export const SignInSessionEndCurrentSchema = SignInSessionCurrentSchema.extend({
  userId: z.string(),
})

/** Whose sessions to end, and until when they were opened. */
export const SignInSessionEndOfSchema = z.object({
  userId: UserId.schema(),
  openedUntil: z.string(),
})

/** The application and the user a session is of, shown whole in its DTO. */
export type SignInSessionReferences = { applicationId: ApplicationDTO, userId: UserDTO }

export type SignInSessionFields = DTO<typeof SignInSessionSchema>
export type SignInSessionDTO =
  Resolved<DTO<typeof SignInSessionPublicSchema>, SignInSessionReferences>
export type SignInSessionOpenDTO = z.input<typeof SignInSessionOpenSchema>
export type SignInSessionCurrentDTO = z.input<typeof SignInSessionCurrentSchema>
export type SignInSessionEndCurrentDTO = z.input<typeof SignInSessionEndCurrentSchema>
export type SignInSessionEndOfDTO = z.input<typeof SignInSessionEndOfSchema>
export type SignInSessionActorOfDTO = z.input<typeof SignInSessionActorOfSchema>
/** A session just opened, with the token for its cookie: the only time the token is seen. */
export type SignInSessionOpenedDTO = { session: SignInSessionDTO, token: string }
