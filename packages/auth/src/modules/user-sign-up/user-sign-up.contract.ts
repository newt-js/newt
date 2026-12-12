import type { DTO }            from '@newt-js/core'
import type { Resolved }       from '@newt-js/core'
import { z }                   from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO } from '../application'
import { UserSignUpFields }    from './user-sign-up.fields'

export type UserSignUpDTO = Resolved<DTO<typeof UserSignUpFields>, UserSignUpReferences>
export type UserSignUpReferences = { applicationId: ApplicationDTO }

export const UserSignUpRequestInput = z.object({
  email: UserSignUpFields.shape.email,
  name: UserSignUpFields.shape.name,
  host: z.string().max(300),
})
export type UserSignUpRequestInput = z.input<typeof UserSignUpRequestInput>
