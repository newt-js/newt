import type { DTO }                       from '@newt-js/core'
import type { Resolved }                  from '@newt-js/core'
import { z }                              from 'zod'
// --------------------------------------------------------
import type { UserDTO }                   from '../user'
import { UserEmailLinkFields }            from './user-email-link.fields'
import type { UserEmailLinkPublicFields } from './user-email-link.fields'

export type UserEmailLinkDTO = Resolved<DTO<typeof UserEmailLinkPublicFields>, UserEmailLinkReferences>
export type UserEmailLinkReferences = { userId: UserDTO }

export const UserEmailLinkResendAccessInput = z.object({
  userId: UserEmailLinkFields.shape.userId,
})
export type UserEmailLinkResendAccessInput = z.input<typeof UserEmailLinkResendAccessInput>

export const UserEmailLinkIssueInput = z.object({
  userId: UserEmailLinkFields.shape.userId,
  returnTo: z.string(),
})
export type UserEmailLinkIssueInput = z.input<typeof UserEmailLinkIssueInput>
export type UserEmailLinkIssueOutput = { address: string }

export const UserEmailLinkRedeemableInput = z.object({
  token: z.string().max(100),
  purposes: z.array(UserEmailLinkFields.shape.purpose),
})
export type UserEmailLinkRedeemableInput = z.input<typeof UserEmailLinkRedeemableInput>
