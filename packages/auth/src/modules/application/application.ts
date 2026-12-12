import { Entity }                          from '@newt-js/core'
import type { EntityInput }                from '@newt-js/core'
import type { z }                          from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO }             from './application.contract'
import { ApplicationFields }               from './application.fields'
import { ApplicationRegistration }         from './attributes/application-registration'
import { AuthHomeFixed }                   from './errors/auth-home-fixed'
import { AuthRegistrationClosed }          from './errors/auth-registration-closed'
import { Application_Created }             from './events/application-created'
import { Application_RegistrationChanged } from './events/application-registration-changed'
import { Application_Renamed }             from './events/application-renamed'
import { Application_Updated }             from './events/application-updated'

/** auth's own application: the one its admins sign in to. */
const AUTH_SLUG = 'auth'

export class Application extends Entity<typeof ApplicationFields> {

  private constructor(input: EntityInput<z.input<typeof ApplicationFields>>, isNew: boolean) {
    super(ApplicationFields, input, isNew)
  }

  static fromDTO(dto: ApplicationDTO & { version: number }): Application {
    return new Application(dto, false)
  }

  static create(props: Pick<z.output<typeof ApplicationFields>, 'slug' | 'name' | 'homeUrl'>): Application {
    const application = new Application(
      { ...props, registration: 'closed' },
      true,
    )
    application.trackEvent(new Application_Created(application.toDTO()))
    return application
  }

  /**
   * Changes what is given, and says so: always `updated`, and besides, `renamed` or `registrationChanged` for what
   * changed of those. auth's own registration stays closed, and its home its console. Its slug never changes.
   */
  update(changes: Partial<Pick<z.output<typeof ApplicationFields>, 'name' | 'registration' | 'homeUrl'>>): void {
    if (this.data.slug === AUTH_SLUG && changes.registration !== undefined && !changes.registration.equals(ApplicationRegistration.closed)) {
      throw new AuthRegistrationClosed()
    }
    if (this.data.slug === AUTH_SLUG && changes.homeUrl !== undefined) {
      throw new AuthHomeFixed()
    }
    const before = this.toDTO()
    // What is not given stays as it is.
    this.change(Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined)))
    const after = this.toDTO()
    const renamed = after.name !== before.name
    const registrationChanged = after.registration !== before.registration
    const homeChanged = after.homeUrl !== before.homeUrl
    if (!renamed && !registrationChanged && !homeChanged) {
      return
    }
    this.trackEvent(new Application_Updated(after))
    if (renamed) {
      this.trackEvent(new Application_Renamed(after))
    }
    if (registrationChanged) {
      this.trackEvent(new Application_RegistrationChanged(after))
    }
  }

}
