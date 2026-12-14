import { DomainEvent }       from '@newt-js/core'
// --------------------------------------------------------
import { ApplicationFields } from '../application.fields'

export class Application_Renamed extends DomainEvent<typeof ApplicationFields> {

  static readonly eventName = 'application.renamed'
  static readonly schema = ApplicationFields

}
