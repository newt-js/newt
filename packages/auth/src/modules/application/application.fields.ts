import { z }                       from 'zod'
// --------------------------------------------------------
import { ApplicationId }           from './attributes/application-id'
import { ApplicationRegistration } from './attributes/application-registration'
import { ApplicationSlug }         from './attributes/application-slug'
import { HomeUrl }                 from './attributes/home-url'

export const ApplicationFields = z.object({
  id: ApplicationId.schema(),
  slug: ApplicationSlug.schema,
  name: z.string().trim().min(1).max(100),
  registration: ApplicationRegistration.schema(),
  /** Where its people go once signed in, when they came from no page of it. */
  homeUrl: HomeUrl.schema(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
