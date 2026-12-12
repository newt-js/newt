import type { DTO }            from '@newt-js/core'
import type { Resolved }       from '@newt-js/core'
import { defineFilter }        from '@newt-js/core'
import { z }                   from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO } from '../application'
import { UserId }              from './attributes/user-id'
import { UserFields }          from './user.fields'

export type UserDTO = Resolved<DTO<typeof UserFields>, UserReferences>
export type UserReferences = { applicationId: ApplicationDTO }

export const UserGrantAccessInput = z.object({
  applicationId: UserFields.shape.applicationId,
  email: UserFields.shape.email.unwrap(),
  name: UserFields.shape.name,
})
export type UserGrantAccessInput = z.input<typeof UserGrantAccessInput>

export const UserProveEmailInput = z.object({
  applicationId: UserFields.shape.applicationId,
  email: UserFields.shape.email.unwrap(),
})
export type UserProveEmailInput = z.input<typeof UserProveEmailInput>

export const UserRenameInput = z.object({
  id: UserFields.shape.id,
  name: UserFields.shape.name,
})
export type UserRenameInput = z.input<typeof UserRenameInput>

export const UserFirstAdminInput = z.object({
  email: UserFields.shape.email.unwrap(),
  name: UserFields.shape.name,
})
export type UserFirstAdminInput = z.input<typeof UserFirstAdminInput>

export const UserFilter = defineFilter({
  id: { field: 'id', value: UserId.schema(), ops: ['eq', 'in'] },
  applicationId: {
    field: 'applicationId',
    value: UserFields.shape.applicationId,
    ops: ['eq'],
  },
  email: { field: 'email', value: UserFields.shape.email.unwrap(), ops: ['eq'] },
  revokedAt: { field: 'revokedAt', value: UserFields.shape.revokedAt, ops: ['eq'] },
  name: { field: 'name', value: z.string(), ops: ['eq', 'ieq'] },
}, { sort: ['email', 'name', 'createdAt'] })
export type UserFilter = z.input<typeof UserFilter.schema>

export type UserSort = z.input<typeof UserFilter.sortSchema>
