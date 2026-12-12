import type { DTO }            from '@newt-js/core'
import type { Resolved }       from '@newt-js/core'
import { z }                   from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO } from '../application'
import { ApplicationId }       from './value-objects/application-id'
import { UserSignUpId }        from './value-objects/user-sign-up-id'

/** Someone who asked to sign up to an application, whether its email was already there or not. */
export const UserSignUpSchema = z.object({
  id: UserSignUpId.schema(),
  applicationId: ApplicationId.schema(),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  name: z.string().trim().min(1).max(100),
  createdAt: z.string(),
  updatedAt: z.string(),
})

/** What is told of a sign-up: its id alone, its name and its email are read from it. */
export const UserSignUpCreatedSchema = UserSignUpSchema.pick({ id: true })

/** Who signs up, and where: the host the request came to says the application, as it does to sign in. */
export const UserSignUpRequestSchema = UserSignUpSchema.pick({
  email: true,
  name: true,
}).extend({ host: z.string().max(300) })

/** The application someone signs up to, shown whole in its DTO. */
export type UserSignUpReferences = { applicationId: ApplicationDTO }

export type UserSignUpDTO = Resolved<DTO<typeof UserSignUpSchema>, UserSignUpReferences>
export type UserSignUpRequestDTO = z.input<typeof UserSignUpRequestSchema>
