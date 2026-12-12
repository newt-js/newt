import { Repository }                  from '@newt-js/core'
import type { ResolvedRow }            from '@newt-js/core'
import type { ContextBase }            from '@newt-js/core/application'
// --------------------------------------------------------
import { ApplicationClient }           from './application-client'
import type { ApplicationClient_Deps } from './application-client.deps'

export class ApplicationClient_Repository extends Repository<ApplicationClient> {

  constructor(base: ContextBase, { application }: ApplicationClient_Deps) {
    super(base, base.database.records('application_client'), {
      scope: 'none',
      // A deleted client is kept for the authorizations that name it: nothing finds it.
      softDelete: true,
      references: {
        applicationId: ids => application.find({ field: 'id', op: 'in', value: ids }),
      },
    })
  }

  protected toEntity(row: ResolvedRow<ApplicationClient>): ApplicationClient {
    return ApplicationClient.fromDTO(row)
  }

}
