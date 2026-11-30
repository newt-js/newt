import { defineEvent }       from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationSchema } from '../application.schema'

/** Any change of an application, whatever it was: who wants to know of every change listens to this one. */
export const Application_Updated = defineEvent(
  'application.updated',
  ApplicationSchema,
)
