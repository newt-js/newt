import { DomainEventEmitter }              from '@newt-js/core'
import { Module }                          from '@newt-js/core'
import type { Page }                       from '@newt-js/core'
import type { PageRequest }                from '@newt-js/core'
import { UseCase }                         from '@newt-js/core'
import { mapPage }                         from '@newt-js/core'
import type { ContextBase }                from '@newt-js/core/application'
import type { HttpRouter }                 from '@newt-js/core/http'
// --------------------------------------------------------
import { Application }                     from './application'
import { Application_Repository }          from './application.repository'
import { registerApplicationRoutes }       from './application.routes'
import type { ApplicationAtHostDTO }       from './application.schema'
import type { ApplicationCreateDTO }       from './application.schema'
import { ApplicationCreateSchema }         from './application.schema'
import type { ApplicationDTO }             from './application.schema'
import { ApplicationFilter }               from './application.schema'
import type { ApplicationFilterDTO }       from './application.schema'
import type { ApplicationSortDTO }         from './application.schema'
import type { ApplicationUpdateDTO }       from './application.schema'
import { ApplicationUpdateSchema }         from './application.schema'
import { ApplicationNotFound }             from './errors/application-not-found'
import { SlugTaken }                       from './errors/slug-taken'
import { Application_Created }             from './events/application-created'
import { Application_RegistrationChanged } from './events/application-registration-changed'
import { Application_Renamed }             from './events/application-renamed'
import { Application_Updated }             from './events/application-updated'
import { accessUrlOf }                     from './services/application-urls'
import { applicationUrlOf }                from './services/application-urls'
import { signInUrlOf }                     from './services/application-urls'
import { slugAtHost }                      from './services/application-urls'
import { ApplicationId }                   from './value-objects/application-id'
import { ApplicationSlug }                 from './value-objects/application-slug'

/** How many slugs made from a name are looked for at once. */
const SLUGS_AT_ONCE = 10

export class Application_Module extends Module {

  /** `app`: where auth's app is at each application's address (its site's `app`), which its pages' links start with. */
  static initialize(
    base: ContextBase,
    router: HttpRouter,
    { app = '/' }: { app?: string } = {},
  ): Application_Module {
    const repository = new Application_Repository(base)
    const module = new Application_Module(base, repository, router, app)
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
    router: HttpRouter,
    private readonly app: string,
  ) {
    super('application', base)
    this.routes = registerApplicationRoutes(router, this)
  }

  @UseCase()
  async create(input: ApplicationCreateDTO): Promise<ApplicationDTO> {
    const { slug, name, homeUrl } = ApplicationCreateSchema.parse(input)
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
  async update(input: ApplicationUpdateDTO): Promise<ApplicationDTO> {
    const { id, ...changes } = ApplicationUpdateSchema.parse(input)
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
    criteria: ApplicationFilterDTO,
    sort?: ApplicationSortDTO,
  ): Promise<ApplicationDTO[]> {
    const found = await this.repository.find(
      ApplicationFilter.toCriteria(criteria),
      { orderBy: ApplicationFilter.toOrder(sort) },
    )
    return found.map(each => each.toDTO())
  }

  @UseCase()
  async paginate(
    criteria: ApplicationFilterDTO,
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
  async fromHost(host: string): Promise<ApplicationAtHostDTO> {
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
