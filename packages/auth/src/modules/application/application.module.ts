import { DomainEventEmitter }              from '@newt-js/core'
import { Module }                          from '@newt-js/core'
import type { Page }                       from '@newt-js/core'
import type { PageRequest }                from '@newt-js/core'
import { UseCase }                         from '@newt-js/core'
import { mapPage }                         from '@newt-js/core'
import type { ContextBase }                from '@newt-js/core/application'
// --------------------------------------------------------
import { Application }                     from './application'
import { ApplicationCreateInput }          from './application.contract'
import type { ApplicationDTO }             from './application.contract'
import { ApplicationFilter }               from './application.contract'
import type { ApplicationFromHostOutput }  from './application.contract'
import type { ApplicationSort }            from './application.contract'
import { ApplicationUpdateInput }          from './application.contract'
import { Application_Repository }          from './application.repository'
import { registerApplicationRoutes }       from './application.routes'
import { ApplicationId }                   from './attributes/application-id'
import { ApplicationSlug }                 from './attributes/application-slug'
import { ApplicationNotFound }             from './errors/application-not-found'
import { SlugTaken }                       from './errors/slug-taken'
import { Application_Created }             from './events/application-created'
import { Application_RegistrationChanged } from './events/application-registration-changed'
import { Application_Renamed }             from './events/application-renamed'
import { Application_Updated }             from './events/application-updated'

/** auth's own application: the one at the base's host itself, and not at a subdomain of it. */
const AUTH_SLUG = 'auth'

/**
 * Where applications are: auth's own at this address, and each other at a subdomain of it. The public address of the
 * backend unless `.env` gives another, as auth's own is the people of whoever uses auth in its process.
 */
function base(): URL {
  return new URL(Bun.env.AUTH_APPLICATIONS_URL || Bun.env.PUBLIC_URL || 'http://localhost:3000')
}

/** The slug of the application a host is of, or null when the host is neither the base's nor one subdomain of it. */
function slugAtHost(host: string): string | null {
  const lower = host.trim().toLowerCase()
  if (lower === base().host) {
    return AUTH_SLUG
  }
  const suffix = `.${base().host}`
  const slug = lower.endsWith(suffix) ? lower.slice(0, -suffix.length) : ''
  // auth's own is only at the base: at a subdomain too, it would have two addresses, and two sessions.
  const isOtherApplication = slug !== AUTH_SLUG && /^[a-z0-9][a-z0-9-]*$/.test(slug)
  return isOtherApplication ? slug : null
}

/** The address of an application: the base's for auth's own, a subdomain of it for any other. */
function applicationUrlOf(slug: string): string {
  const url = base()
  return slug === AUTH_SLUG ? url.origin : `${url.protocol}//${slug}.${url.host}`
}

/** Where auth's app is at each address: `/auth` gives `/auth/sign-in`; the root, `/sign-in`. */
function pageOf(slug: string, app: string, page: string): string {
  return `${applicationUrlOf(slug)}${app.replace(/\/+$/, '')}/${page}`
}

/** auth's login page at an application's address, in auth's app at `app`. */
function signInUrlOf(slug: string, app = '/'): string {
  return pageOf(slug, app, 'sign-in')
}

/** auth's page to set a password from an email link, at an application's address: the token goes in the fragment. */
function accessUrlOf(slug: string, app = '/'): string {
  return pageOf(slug, app, 'access')
}

/** How many slugs made from a name are looked for at once. */
const SLUGS_AT_ONCE = 10

export class Application_Module extends Module {

  /** `app`: where auth's app is at each application's address (its site's `app`), which its pages' links start with. */
  static initialize(
    base: ContextBase,
    { app = '/' }: { app?: string } = {},
  ): Application_Module {
    const repository = new Application_Repository(base)
    const module = new Application_Module(base, repository, app)
    return module
  }

  readonly events = {
    created: new DomainEventEmitter(this.bus, Application_Created),
    updated: new DomainEventEmitter(this.bus, Application_Updated),
    renamed: new DomainEventEmitter(this.bus, Application_Renamed),
    registrationChanged: new DomainEventEmitter(this.bus, Application_RegistrationChanged),
  }

  readonly routes

  private constructor(
    base: ContextBase,
    private readonly repository: Application_Repository,
    private readonly app: string,
  ) {
    super('application', base)
    this.routes = registerApplicationRoutes(base.router, this)
  }

  @UseCase()
  async create(input: ApplicationCreateInput): Promise<ApplicationDTO> {
    const { slug, name, homeUrl } = ApplicationCreateInput.parse(input)
    const given = slug !== undefined
    if (given && await this.isTaken(slug)) {
      throw new SlugTaken()
    }
    const free = given ? slug : await this.freeSlugFor(name)
    const application = Application.create({ slug: free, name, homeUrl })
    await this.repository.persist(application)
    return application.toDTO()
  }

  /** Changes an application's name, its home, or whether anyone may sign up; its slug stays, as every client and session counts on it. */
  @UseCase()
  async update(input: ApplicationUpdateInput): Promise<ApplicationDTO> {
    const { id, ...changes } = ApplicationUpdateInput.parse(input)
    const [application] = await this.repository.find({ id }, { limit: 1 })
    if (!application) {
      throw new ApplicationNotFound()
    }
    application.update(changes)
    await this.repository.persist(application)
    return application.toDTO()
  }

  @UseCase()
  async get(id: string): Promise<ApplicationDTO> {
    const [application] = await this.repository.find(
      { id: new ApplicationId(id) },
      { limit: 1 },
    )
    if (!application) {
      throw new ApplicationNotFound()
    }
    return application.toDTO()
  }

  @UseCase()
  async find(
    criteria: ApplicationFilter,
    sort?: ApplicationSort,
  ): Promise<ApplicationDTO[]> {
    const found = await this.repository.find(
      ApplicationFilter.toCriteria(criteria),
      { orderBy: ApplicationFilter.toOrder(sort) },
    )
    return found.map(each => each.toDTO())
  }

  @UseCase()
  async paginate(
    criteria: ApplicationFilter,
    page: PageRequest,
  ): Promise<Page<ApplicationDTO>> {
    const found = await this.repository.paginate(
      ApplicationFilter.toCriteria(criteria),
      page,
      { newestFirst: true },
    )
    return mapPage(found, each => each.toDTO())
  }

  private async isTaken(slug: string): Promise<boolean> {
    const found = await this.repository.find({ slug }, { limit: 1 })
    return found.length > 0
  }

  /** The slug made from the name or, when taken, the first free `-2`, `-3`… */
  private async freeSlugFor(name: string): Promise<string> {
    const slug = ApplicationSlug.fromName(name)
    for (let from = 1; ; from += SLUGS_AT_ONCE) {
      const tried = ApplicationSlug.numbered(slug, from, SLUGS_AT_ONCE)
      const found = await this.repository.find({ slug: { in: tried } })
      const taken = new Set(found.map(each => each.toDTO().slug))
      const free = tried.find(each => !taken.has(each))
      if (free !== undefined) {
        return free
      }
    }
  }

  /**
   * The application a request is for, by its host: each one has its own subdomain, so a login is never generic.
   * A host that is not one of them, or of an application that does not exist, `ApplicationNotFound`.
   */
  @UseCase()
  async fromHost(host: string): Promise<ApplicationFromHostOutput> {
    const slug = slugAtHost(host)
    const [application] = slug === null ? [] : await this.repository.find({ slug }, { limit: 1 })
    if (!application) {
      throw new ApplicationNotFound()
    }
    return { application: application.toDTO(), url: applicationUrlOf(slug!) }
  }

  /** Where an application's people sign in: auth's login page, at its subdomain. */
  @UseCase()
  async signInUrl(slug: string): Promise<string> {
    return signInUrlOf(slug, this.app)
  }

  /** The address of an application: auth's own at its base, each other at a subdomain of it. */
  @UseCase()
  async url(slug: string): Promise<string> {
    return applicationUrlOf(slug)
  }

  /** Where an application's people set their password from an email link: auth's page, at its subdomain. */
  @UseCase()
  async accessUrl(slug: string): Promise<string> {
    return accessUrlOf(slug, this.app)
  }

}
