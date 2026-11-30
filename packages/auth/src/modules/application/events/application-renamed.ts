import { defineEvent }       from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationSchema } from '../application.schema'

export const Application_Renamed = defineEvent(
  'application.renamed',
  ApplicationSchema,
)
