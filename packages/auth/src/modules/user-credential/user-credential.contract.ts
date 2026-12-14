import type { DTO }                        from '@newt-js/core'
import type { Resolved }                   from '@newt-js/core'
import { defineFilter }                    from '@newt-js/core'
import { z }                               from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO }             from '../application'
import type { UserDTO }                    from '../user'
import { UserCredentialKind }              from './attributes/user-credential-kind'
import { UserId }                          from './attributes/user-id'
import { UserCredentialFields }            from './user-credential.fields'
import type { UserCredentialPublicFields } from './user-credential.fields'

const LONGEST_PASSWORD = 256

export type UserCredentialDTO = Resolved<DTO<typeof UserCredentialPublicFields>, UserCredentialReferences>
export type UserCredentialReferences = { userId: UserDTO }

export const UserCredentialPasswordInput = z.object({
  userId: UserCredentialFields.shape.userId,
  password: z.string().min(8).max(LONGEST_PASSWORD),
})
export type UserCredentialPasswordInput = z.input<typeof UserCredentialPasswordInput>

export type UserCredentialSetupStepOutput = (
  | { step: 'admin' }
  | { step: 'password', admin: UserDTO }
  | { step: 'done' }
) & {
  signIn: string,
}

export const UserCredentialFromEmailLinkInput = z.object({
  token: z.string().max(100),
  password: UserCredentialPasswordInput.shape.password,
  name: z.string().trim().min(1).max(100).optional(),
})
export type UserCredentialFromEmailLinkInput = z.input<typeof UserCredentialFromEmailLinkInput>
export type UserCredentialFromEmailLinkOutput = { user: UserDTO, name: string | null }

export const UserCredentialEntranceInput = z.object({
  host: z.string(),
  clientId: z.string(),
  clientSecret: z.string(),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  returnTo: z.string().max(4000),
})
export type UserCredentialEntranceInput = z.input<typeof UserCredentialEntranceInput>
export type UserCredentialEntranceOutput = { application: ApplicationDTO, email: string, returnTo: string, needsPassword: boolean }

export const UserCredentialDeleteInput = z.object({
  userId: UserCredentialFields.shape.userId,
  setUntil: z.string(),
})
export type UserCredentialDeleteInput = z.input<typeof UserCredentialDeleteInput>

export const UserCredentialVerifyInput = z.object({
  userId: UserCredentialFields.shape.userId,
  password: z.string().max(LONGEST_PASSWORD),
})
export type UserCredentialVerifyInput = z.input<typeof UserCredentialVerifyInput>

export const UserCredentialFilter = defineFilter({
  userId: { field: 'userId', value: UserId.schema(), ops: ['eq'] },
  kind: { field: 'kind', value: UserCredentialKind.schema(), ops: ['eq'] },
}, { sort: ['createdAt'] })
export type UserCredentialFilter = z.input<typeof UserCredentialFilter.schema>
