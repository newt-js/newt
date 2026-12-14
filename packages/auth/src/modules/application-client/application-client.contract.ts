import type { DTO }                           from '@newt-js/core'
import type { Resolved }                      from '@newt-js/core'
import { defineFilter }                       from '@newt-js/core'
import { z }                                  from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO }                from '../application'
import { ApplicationClientFields }            from './application-client.fields'
import type { ApplicationClientPublicFields } from './application-client.fields'
import { ApplicationClientId }                from './attributes/application-client-id'
import { ApplicationId }                      from './attributes/application-id'

export type ApplicationClientDTO =
  Resolved<DTO<typeof ApplicationClientPublicFields>, ApplicationClientReferences>
export type ApplicationClientReferences = { applicationId: ApplicationDTO }

export const ApplicationClientRegisterInput = z.object({
  applicationId: ApplicationClientFields.shape.applicationId,
  name: ApplicationClientFields.shape.name,
  redirectUris: ApplicationClientFields.shape.redirectUris,
  postLogoutRedirectUris: ApplicationClientFields.shape.postLogoutRedirectUris.optional(),
  backchannelLogoutUri: ApplicationClientFields.shape.backchannelLogoutUri.optional(),
})
export type ApplicationClientRegisterInput = z.input<typeof ApplicationClientRegisterInput>
export type ApplicationClientRegisterOutput = { client: ApplicationClientDTO, secret: string }

export const ApplicationClientUpdateInput = z.object({
  id: ApplicationClientFields.shape.id,
  name: ApplicationClientFields.shape.name.optional(),
  redirectUris: ApplicationClientFields.shape.redirectUris.optional(),
  postLogoutRedirectUris: ApplicationClientFields.shape.postLogoutRedirectUris.optional(),
  backchannelLogoutUri: ApplicationClientFields.shape.backchannelLogoutUri.optional(),
})
export type ApplicationClientUpdateInput = z.input<typeof ApplicationClientUpdateInput>

export const ApplicationClientVerifySecretInput = z.object({
  clientId: ApplicationClientFields.shape.id,
  secret: z.string().max(200),
})
export type ApplicationClientVerifySecretInput = z.input<typeof ApplicationClientVerifySecretInput>

export const ApplicationClientFilter = defineFilter({
  id: { field: 'id', value: ApplicationClientId.schema(), ops: ['eq', 'in'] },
  applicationId: { field: 'applicationId', value: ApplicationId.schema(), ops: ['eq'] },
}, { sort: ['name', 'createdAt'] })
export type ApplicationClientFilter = z.input<typeof ApplicationClientFilter.schema>

export type ApplicationClientSort = z.input<typeof ApplicationClientFilter.sortSchema>
