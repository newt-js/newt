import type { DTO }            from '@newt-js/core'
import { z }                   from 'zod'
// --------------------------------------------------------
import { ApplicationClientId } from './attributes/application-client-id'
import { ApplicationId }       from './attributes/application-id'
import { RedirectUri }         from './attributes/redirect-uri'

/** A program that signs people in to an application through OAuth. Its secret is only ever kept hashed. */
export const ApplicationClientFields = z.object({
  id: ApplicationClientId.schema(),
  applicationId: ApplicationId.schema(),
  name: z.string().trim().min(1).max(100),
  secretHash: z.string(),
  redirectUris: z.array(RedirectUri.schema()).min(1).max(20),
  postLogoutRedirectUris: z.array(RedirectUri.schema()).max(20),
  backchannelLogoutUri: RedirectUri.schema().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type ApplicationClientFields = DTO<typeof ApplicationClientFields>

/** What a client shows: never its secret's hash. */
export const ApplicationClientPublicFields = ApplicationClientFields.omit({ secretHash: true })
