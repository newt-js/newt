import { defineEvent }                   from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationClientPublicSchema } from '../application-client.schema'

export const ApplicationClient_Updated = defineEvent(
  'applicationClient.updated',
  ApplicationClientPublicSchema,
)
