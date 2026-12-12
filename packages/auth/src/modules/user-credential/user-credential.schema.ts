import type { DTO }            from '@newt-js/core'
import type { Resolved }       from '@newt-js/core'
import { defineFilter }        from '@newt-js/core'
import { z }                   from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO } from '../application'
import type { UserDTO }        from '../user'
import { UserCredentialId }    from './value-objects/user-credential-id'
import { UserCredentialKind }  from './value-objects/user-credential-kind'
import { UserEmailLinkId }     from './value-objects/user-email-link-id'
import { UserId }              from './value-objects/user-id'

/** Long enough for a pass phrase, short enough to hash cheaply. */
const LONGEST_PASSWORD = 256

/** How a user proves who it is: today, a password. */
export const UserCredentialSchema = z.object({
  id: UserCredentialId.schema(),
  userId: UserId.schema(),
  kind: UserCredentialKind.schema(),
  secretHash: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

/** What a credential shows: never its secret. */
export const UserCredentialPublicSchema = UserCredentialSchema.omit({
  secretHash: true,
})

/** A new password: as it was typed, never trimmed. */
export const UserCredentialPasswordSchema = z.object({
  userId: UserId.schema(),
  password: z.string().min(8).max(LONGEST_PASSWORD),
})

/** A password from a link sent by email: the first one, or a new one in place of one lost. */
export const UserCredentialFromEmailLinkSchema = z.object({
  token: z.string().max(100),
  password: UserCredentialPasswordSchema.shape.password,
  // Who was made from its email alone chooses its name now.
  name: z.string().trim().min(1).max(100).optional(),
})

/** A client asks where to send the browser of someone whose email it vouches for, on its way to `returnTo`. */
export const UserCredentialEntranceSchema = z.object({
  host: z.string(),
  clientId: z.string(),
  clientSecret: z.string(),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  returnTo: z.string().max(4000),
})

/** Whose password was set, and from which link. */
export const UserCredentialSetFromEmailLinkSchema = z.object({
  userId: UserId.schema(),
  emailLinkId: UserEmailLinkId.schema(),
})

/** Whose credentials to delete, and until when they were set. */
export const UserCredentialDeleteSchema = z.object({
  userId: UserId.schema(),
  setUntil: z.string(),
})

/** A password to check, old rules or not: only its length is bounded. */
export const UserCredentialVerifySchema = z.object({
  userId: UserId.schema(),
  password: z.string().max(LONGEST_PASSWORD),
})

/** The user a credential is of, shown whole in its DTO. */
export type UserCredentialReferences = { userId: UserDTO }

export const UserCredentialFilter = defineFilter({
  userId: { field: 'userId', value: UserId.schema(), ops: ['eq'] },
  kind: { field: 'kind', value: UserCredentialKind.schema(), ops: ['eq'] },
}, { sort: ['createdAt'] })

export type UserCredentialFilterDTO = z.input<typeof UserCredentialFilter.schema>
export type UserCredentialFields = DTO<typeof UserCredentialSchema>
export type UserCredentialDTO = Resolved<DTO<typeof UserCredentialPublicSchema>, UserCredentialReferences>
export type UserCredentialPasswordDTO =
  z.input<typeof UserCredentialPasswordSchema>
export type UserCredentialFromEmailLinkDTO = z.input<typeof UserCredentialFromEmailLinkSchema>
export type UserCredentialDeleteDTO = z.input<typeof UserCredentialDeleteSchema>
export type UserCredentialEntranceDTO = z.input<typeof UserCredentialEntranceSchema>
/** Whether who has that email still has no password, so it is to choose one before it goes on. */
export type UserCredentialEntranceGivenDTO = { application: ApplicationDTO, email: string, returnTo: string, needsPassword: boolean }
/** Whose password was set, and the name it chose, if it was asked for one. */
export type UserCredentialFirstPasswordDTO = { user: UserDTO, name: string | null }
export type UserCredentialVerifyDTO =
  z.input<typeof UserCredentialVerifySchema>
/** Where the setup is: its first admin still to come, that admin's password, or done. */
export type UserCredentialSetupDTO = (
  | { step: 'admin' }
  | { step: 'password', admin: UserDTO }
  | { step: 'done' }
) & {
  /** Where auth's admins sign in once it is done: auth's login page, at its own subdomain. */
  signIn: string
}
