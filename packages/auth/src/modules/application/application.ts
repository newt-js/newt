import { Entity }                          from '@newt-js/core'
import type { EntityInput }                from '@newt-js/core'
import type { z }                          from 'zod'
// --------------------------------------------------------
import type { ApplicationDTO }             from './application.schema'
import { ApplicationSchema }               from './application.schema'
import { AuthHomeFixed }                   from './errors/auth-home-fixed'
import { AuthRegistrationClosed }          from './errors/auth-registration-closed'
import { Application_Created }             from './events/application-created'
import { Application_RegistrationChanged } from './events/application-registration-changed'
import { Application_Renamed }             from './events/application-renamed'
import { Application_Updated }             from './events/application-updated'
import { ApplicationRegistration }         from './value-objects/application-registration'

/** auth's own application: the one its admins sign in to. */
const AUTH_SLUG = 'auth'

export type ApplicationCreateProps = Pick<z.output<typeof ApplicationSchema>, 'slug' | 'name' | 'homeUrl'>

/** What of an application can change: its slug never does. */
export type ApplicationUpdateProps = Partial<Pick<z.output<typeof ApplicationSchema>, 'name' | 'registration' | 'homeUrl'>>

export class Application extends Entity<typeof ApplicationSchema> {

  private constructor(input: EntityInput<z.input<typeof ApplicationSchema>>, isNew: boolean) {
    super(ApplicationSchema, input, isNew)
  }

  static fromDTO(dto: ApplicationDTO & { version: number }): Application {
    return new Application(dto, false)
  }

  static create(props: ApplicationCreateProps): Application {
    const application = new Application(
      { ...props, registration: 'closed' },
      true,
    )
    application.trackEvent(new Application_Created(application.toDTO()))
    return application
  }

  /**
   * Changes what is given, and says so: always `updated`, and besides, `renamed` or `registrationChanged` for what
   * changed of those. auth's own registration stays closed, and its home its console.
   */
  update(changes: ApplicationUpdateProps): void {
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
