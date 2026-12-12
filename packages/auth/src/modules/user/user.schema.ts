import type { DTO }            from '@newt-js/core'
import type { Resolved }       from '@newt-js/core'
import { defineFilter }        from '@newt-js/core'
import { z }                   from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO } from '../application'
import { ApplicationId }       from './value-objects/application-id'
import { UserId }              from './value-objects/user-id'

/** Kept in lower case: `Ana@Example.com` and `ana@example.com` are one. */
const EMAIL = z.string().trim().toLowerCase().max(254).pipe(z.email())

/** A user of one application: tokens say its id, never its email. */
export const UserSchema = z.object({
  id: UserId.schema(),
  applicationId: ApplicationId.schema(),
  email: EMAIL.nullable(),
  emailVerified: z.boolean(),
  name: z.string().trim().min(1).max(100),
  revokedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

/** The first admin of auth: it signs in by its email, so it has one. */
export const UserFirstAdminSchema = z.object({
  email: EMAIL,
  name: UserSchema.shape.name,
})

/** Someone given access to an application by an admin: it signs in by its email, so it has one. */
export const UserGrantAccessSchema = z.object({
  applicationId: ApplicationId.schema(),
  email: EMAIL,
  name: UserSchema.shape.name,
})

/** An email a client of the application vouches for: it saw that its owner reads it. */
export const UserProveEmailSchema = z.object({
  applicationId: ApplicationId.schema(),
  email: EMAIL,
})

/** The name someone chose, with the id of its user. */
export const UserRenameSchema = UserSchema.pick({ id: true, name: true })

/** Who was given access, and to what: ids only, the email is read from the user. */
export const UserAccessGrantedSchema = UserSchema.pick({ id: true, applicationId: true })

/** Who signed up, and to what: ids only, as who was given access. */
export const UserSignedUpSchema = UserAccessGrantedSchema

/** Whose access was taken away, from what, and when: ids only, as who was given it. */
export const UserAccessRevokedSchema = UserSchema.pick({ id: true, applicationId: true }).extend({ revokedAt: z.string() })

export const UserFilter = defineFilter({
  id: { field: 'id', value: UserId.schema(), ops: ['eq', 'in'] },
  applicationId: {
    field: 'applicationId',
    value: ApplicationId.schema(),
    ops: ['eq'],
  },
  email: { field: 'email', value: EMAIL, ops: ['eq'] },
  // Null, those with access.
  revokedAt: { field: 'revokedAt', value: UserSchema.shape.revokedAt, ops: ['eq'] },
  name: { field: 'name', value: z.string(), ops: ['eq', 'ieq'] },
}, { sort: ['email', 'name', 'createdAt'] })

/** The application a user belongs to, shown whole in its DTO. */
export type UserReferences = { applicationId: ApplicationDTO }

export type UserDTO = Resolved<DTO<typeof UserSchema>, UserReferences>
export type UserFirstAdminDTO = z.input<typeof UserFirstAdminSchema>
export type UserGrantAccessDTO = z.input<typeof UserGrantAccessSchema>
export type UserProveEmailDTO = z.input<typeof UserProveEmailSchema>
export type UserRenameDTO = z.input<typeof UserRenameSchema>
export type UserFilterDTO = z.input<typeof UserFilter.schema>
export type UserSortDTO = z.input<typeof UserFilter.sortSchema>
