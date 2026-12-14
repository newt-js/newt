import type { DTO }          from '@newt-js/core'
import { defineFilter }      from '@newt-js/core'
import { z }                 from 'zod'
// --------------------------------------------------------
import { ApplicationFields } from './application.fields'
import { ApplicationId }     from './attributes/application-id'

export type ApplicationDTO = DTO<typeof ApplicationFields>

const GivenHomeUrl = ApplicationFields.shape.homeUrl.refine(url => !url.isAuthPage())

export const ApplicationCreateInput = z.object({
  slug: ApplicationFields.shape.slug.optional(),
  name: ApplicationFields.shape.name,
  homeUrl: GivenHomeUrl,
})
export type ApplicationCreateInput = z.input<typeof ApplicationCreateInput>

export const ApplicationUpdateInput = z.object({
  id: ApplicationFields.shape.id,
  name: ApplicationFields.shape.name.optional(),
  registration: ApplicationFields.shape.registration.optional(),
  homeUrl: GivenHomeUrl.optional(),
})
export type ApplicationUpdateInput = z.input<typeof ApplicationUpdateInput>

export type ApplicationFromHostOutput = { application: ApplicationDTO, url: string }

export const ApplicationFilter = defineFilter({
  id: { field: 'id', value: ApplicationId.schema(), ops: ['eq', 'in'] },
  slug: {
    field: 'slug',
    value: z.string().trim().toLowerCase(),
    ops: ['eq'],
  },
  name: { field: 'name', value: z.string(), ops: ['eq', 'ieq'] },
}, { sort: ['name', 'createdAt'] })
export type ApplicationFilter = z.input<typeof ApplicationFilter.schema>

export type ApplicationSort = z.input<typeof ApplicationFilter.sortSchema>
