import type { DTO }                from '@newt-js/core'
import type { Resolved }           from '@newt-js/core'
import { z }                       from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO }     from '../application'
import { UserPasswordResetFields } from './user-password-reset.fields'

export type UserPasswordResetDTO = Resolved<DTO<typeof UserPasswordResetFields>, UserPasswordResetReferences>
export type UserPasswordResetReferences = { applicationId: ApplicationDTO }

export const UserPasswordResetCreateInput = z.object({
  email: UserPasswordResetFields.shape.email,
  host: z.string().max(300),
})
export type UserPasswordResetCreateInput = z.input<typeof UserPasswordResetCreateInput>
