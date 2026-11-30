import { defineEvent }       from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationSchema } from '../application.schema'

export const Application_RegistrationChanged = defineEvent(
  'application.registration_changed',
  ApplicationSchema,
)
