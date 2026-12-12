import { DomainEvent }       from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationSchema } from '../application.schema'

export class Application_Renamed extends DomainEvent<typeof ApplicationSchema> {

  static readonly eventName = 'application.renamed'
  static readonly schema = ApplicationSchema

}
