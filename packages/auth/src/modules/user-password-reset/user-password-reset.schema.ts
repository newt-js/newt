import type { DTO }            from '@newt-js/core'
import type { Resolved }       from '@newt-js/core'
import { z }                   from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO } from '../application'
import { ApplicationId }       from './value-objects/application-id'
import { UserPasswordResetId } from './value-objects/user-password-reset-id'

/** Someone who asked to choose a new password in an application, whether it has a user with that email or not. */
export const UserPasswordResetSchema = z.object({
  id: UserPasswordResetId.schema(),
  applicationId: ApplicationId.schema(),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  createdAt: z.string(),
  updatedAt: z.string(),
})

/** What is told of a reset: its id alone, its email is read from it. */
export const UserPasswordResetCreatedSchema = UserPasswordResetSchema.pick({ id: true })

/** Who asks, and where: the host the request came to says the application, as it does to sign in. */
export const UserPasswordResetCreateSchema = UserPasswordResetSchema.pick({ email: true }).extend({ host: z.string().max(300) })

/** The application it was asked for in, shown whole in its DTO. */
export type UserPasswordResetReferences = { applicationId: ApplicationDTO }

export type UserPasswordResetDTO = Resolved<DTO<typeof UserPasswordResetSchema>, UserPasswordResetReferences>
export type UserPasswordResetCreateDTO = z.input<typeof UserPasswordResetCreateSchema>
