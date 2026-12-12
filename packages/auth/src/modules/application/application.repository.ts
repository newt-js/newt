import { Repository }       from '@newt-js/core'
import type { ResolvedRow } from '@newt-js/core'
import type { ContextBase } from '@newt-js/core/application'
// --------------------------------------------------------
import { Application }      from './application'

export class Application_Repository extends Repository<Application> {

  constructor(base: ContextBase) {
    super(base, base.database.records('application'), { scope: 'none' })
  }

  protected toEntity(
    row: ResolvedRow<Application>,
  ): Application {
    return Application.fromDTO(row)
  }

}
