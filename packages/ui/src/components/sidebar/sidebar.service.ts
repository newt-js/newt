import { BreakpointObserver }           from '@angular/cdk/layout'
import { DOCUMENT }                     from '@angular/common'
import { isPlatformBrowser }            from '@angular/common'
import { Injectable }                   from '@angular/core'
import { PLATFORM_ID }                  from '@angular/core'
import { REQUEST }                      from '@angular/core'
import { computed }                     from '@angular/core'
import { inject }                       from '@angular/core'
import { signal }                       from '@angular/core'
import { toSignal }                     from '@angular/core/rxjs-interop'
import { map }                          from 'rxjs'
import { of }                           from 'rxjs'
// --------------------------------------------------------
import { UI_SIDEBAR_COOKIE_MAX_AGE }    from './sidebar.constants'
import { UI_SIDEBAR_COOKIE_NAME }       from './sidebar.constants'
import { UI_SIDEBAR_MOBILE_BREAKPOINT } from './sidebar.constants'

export type UiSidebarState = 'expanded' | 'collapsed'

/** Controls one sidebar. Provided by `UiSidebarProvider`, not the root, so two providers keep their own state. */
@Injectable()
export class UiSidebarService {
  private readonly breakpointObserver = inject(BreakpointObserver)
  private readonly document = inject(DOCUMENT)
  private readonly request = inject(REQUEST, { optional: true })
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID))

  /** Persisted state, read from `document.cookie` on the client and from the `Cookie` header on the server. */
  private readonly persistedOpen = this.readPersistedOpen()

  private readonly internalOpen = signal(this.persistedOpen ?? true)
  private readonly internalOpenMobile = signal(false)

  /**
   * False once the provider set an explicit `defaultOpen`. Such a provider never reads the cookie
   * back, so writing it would only change the initial state of every other provider on the site.
   */
  private persistOpen = true

  /** Mirrors the provider's `open` input. `undefined` means the provider is uncontrolled. */
  readonly controlledOpen = signal<boolean | undefined>(undefined)

  /** Wired by the provider so `setOpen` can emit its `openChange` output. */
  onOpenChange?: (open: boolean) => void

  readonly isMobile = toSignal(
    this.isBrowser
      ? this.breakpointObserver.observe(UI_SIDEBAR_MOBILE_BREAKPOINT).pipe(map(result => result.matches))
      : of(false),
    { initialValue: false },
  )

  readonly open = computed(() => this.controlledOpen() ?? this.internalOpen())
  readonly openMobile = this.internalOpenMobile.asReadonly()
  readonly state = computed<UiSidebarState>(() => (this.open() ? 'expanded' : 'collapsed'))

  setOpen(value: boolean | ((open: boolean) => boolean)): void {
    const openState = typeof value === 'function' ? value(this.open()) : value

    // In controlled mode the consumer owns the state: only report the request.
    if (this.controlledOpen() === undefined) {
      this.internalOpen.set(openState)
    }

    this.onOpenChange?.(openState)
    this.persist(openState)
  }

  setOpenMobile(open: boolean): void {
    this.internalOpenMobile.set(open)
  }

  toggleSidebar(): void {
    if (this.isMobile()) {
      this.internalOpenMobile.update(open => !open)
    } else {
      this.setOpen(open => !open)
    }
  }

  /**
   * Applies the provider's `defaultOpen`. Left unset, the cookie decides. Set, it wins, and the provider stops
   * writing the cookie, so its state does not decide for every other provider on the site.
   */

  applyDefaultOpen(defaultOpen: boolean | undefined): void {
    if (defaultOpen !== undefined) {
      this.persistOpen = false
      this.internalOpen.set(defaultOpen)
      return
    }

    if (this.persistedOpen === undefined) {
      this.internalOpen.set(true)
    }
  }

  private persist(open: boolean): void {
    if (!this.isBrowser || !this.persistOpen) {
      return
    }

    this.document.cookie = `${UI_SIDEBAR_COOKIE_NAME}=${open}; path=/; max-age=${UI_SIDEBAR_COOKIE_MAX_AGE}`
  }

  private readPersistedOpen(): boolean | undefined {
    const cookies = this.isBrowser ? this.document.cookie : this.request?.headers?.get('cookie')
    if (!cookies) {
      return undefined
    }

    const match = new RegExp(`(?:^|;\\s*)${UI_SIDEBAR_COOKIE_NAME}=(true|false)`).exec(cookies)
    return match ? match[1] === 'true' : undefined
  }
}
