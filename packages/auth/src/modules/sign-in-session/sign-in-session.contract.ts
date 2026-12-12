import type { DTO }                       from '@newt-js/core'
import type { Resolved }                  from '@newt-js/core'
import { z }                              from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO }            from '../application'
import type { UserDTO }                   from '../user'
import { SignInSessionFields }            from './sign-in-session.fields'
import type { SignInSessionPublicFields } from './sign-in-session.fields'

export type SignInSessionDTO =
  Resolved<DTO<typeof SignInSessionPublicFields>, SignInSessionReferences>
export type SignInSessionReferences = { applicationId: ApplicationDTO, userId: UserDTO }

export const SignInSessionOpenInput = z.object({
  attemptId: SignInSessionFields.shape.attemptId,
})
export type SignInSessionOpenInput = z.input<typeof SignInSessionOpenInput>
export type SignInSessionOpenOutput = { session: SignInSessionDTO, token: string }

export const SignInSessionCurrentInput = z.object({
  cookies: z.record(z.string(), z.string()),
  applicationSlug: z.string(),
})
export type SignInSessionCurrentInput = z.input<typeof SignInSessionCurrentInput>

export const SignInSessionTokenInput = z.string().max(100)
export type SignInSessionTokenInput = z.input<typeof SignInSessionTokenInput>

export const SignInSessionActorOfInput = z.object({
  token: SignInSessionTokenInput,
  applicationSlug: z.string(),
})
export type SignInSessionActorOfInput = z.input<typeof SignInSessionActorOfInput>

export const SignInSessionEndCurrentInput = z.object({
  cookies: z.record(z.string(), z.string()),
  applicationSlug: z.string(),
  userId: z.string(),
})
export type SignInSessionEndCurrentInput = z.input<typeof SignInSessionEndCurrentInput>

export const SignInSessionEndOfInput = z.object({
  userId: SignInSessionFields.shape.userId,
  openedUntil: z.string(),
})
export type SignInSessionEndOfInput = z.input<typeof SignInSessionEndOfInput>
