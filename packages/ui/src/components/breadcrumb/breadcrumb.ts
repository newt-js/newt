import { LocationStrategy }               from '@angular/common'
import { ChangeDetectionStrategy }        from '@angular/core'
import { Component }                      from '@angular/core'
import { ElementRef }                     from '@angular/core'
import { TemplateRef }                    from '@angular/core'
import { ViewEncapsulation }              from '@angular/core'
import { booleanAttribute }               from '@angular/core'
import { computed }                       from '@angular/core'
import { contentChild }                   from '@angular/core'
import { contentChildren }                from '@angular/core'
import { inject }                         from '@angular/core'
import { input }                          from '@angular/core'
import { ActivatedRoute }                 from '@angular/router'
import type { NavigationBehaviorOptions } from '@angular/router'
import type { Params }                    from '@angular/router'
import type { QueryParamsHandling }       from '@angular/router'
import { Router }                         from '@angular/router'
import { UrlTree }                        from '@angular/router'
import { NgIcon }                         from '@ng-icons/core'
import { provideIcons }                   from '@ng-icons/core'
import { lucideChevronRight }             from '@ng-icons/lucide'
import { lucideEllipsis }                 from '@ng-icons/lucide'
import type { ClassValue }                from 'clsx'
// --------------------------------------------------------
import { UiStringTemplateOutlet }         from '../../core/directives/string-template-outlet'
import { mergeClasses }                   from '../../utils/merge-classes'
import type { UiBreadcrumbAlign }         from './breadcrumb.variants'
import type { UiBreadcrumbEllipsisColor } from './breadcrumb.variants'
import type { UiBreadcrumbSize }          from './breadcrumb.variants'
import type { UiBreadcrumbWrap }          from './breadcrumb.variants'
import { breadcrumbEllipsisVariants }     from './breadcrumb.variants'
import { breadcrumbItemVariants }         from './breadcrumb.variants'
import { breadcrumbLinkVariants }         from './breadcrumb.variants'
import { breadcrumbListVariants }         from './breadcrumb.variants'
import { breadcrumbPageVariants }         from './breadcrumb.variants'
import { breadcrumbSeparatorVariants }    from './breadcrumb.variants'
import { breadcrumbVariants }             from './breadcrumb.variants'

type BreadcrumbRouterLink = string | readonly unknown[] | UrlTree | null | undefined

@Component({
  selector: 'ui-breadcrumb-ellipsis, [ui-breadcrumb-ellipsis]',
  imports: [NgIcon],
  template: `
    <ng-icon name="lucideEllipsis" class="size-4!" aria-hidden="true" />
    @if (label()) {
      <span class="sr-only">{{ label() }}</span>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideEllipsis })],
  host: {
    'data-slot': 'breadcrumb-ellipsis',
    '[class]': 'classes()',
  },
  exportAs: 'uiBreadcrumbEllipsis',
})
export class UiBreadcrumbEllipsis {
  readonly color = input<UiBreadcrumbEllipsisColor>('muted')
  readonly label = input('More breadcrumbs')

  readonly class = input<ClassValue>('')
  protected readonly classes = computed(() =>
    mergeClasses(breadcrumbEllipsisVariants({ color: this.color() }), this.class()),
  )
}

@Component({
  selector: 'ui-breadcrumb-page, [ui-breadcrumb-page]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'breadcrumb-page',
    'aria-current': 'page',
    '[class]': 'classes()',
  },
  exportAs: 'uiBreadcrumbPage',
})
export class UiBreadcrumbPage {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(breadcrumbPageVariants(), this.class()))
}

@Component({
  selector: 'ui-breadcrumb-link, [ui-breadcrumb-link]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'breadcrumb-link',
    '[attr.role]': 'role()',
    '[attr.tabindex]': 'tabIndex()',
    '[attr.href]': 'resolvedHref()',
    '[class]': 'classes()',
    '(click)': 'navigate($event)',
    '(keydown)': 'activateFromKeyboard($event)',
  },
  exportAs: 'uiBreadcrumbLink',
})
export class UiBreadcrumbLink {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef)
  private readonly router = inject(Router, { optional: true })
  private readonly activatedRoute = inject(ActivatedRoute, { optional: true })
  private readonly locationStrategy = inject(LocationStrategy, { optional: true })

  readonly routerLink = input<BreadcrumbRouterLink>(null)
  readonly queryParams = input<Params | null | undefined>()
  readonly fragment = input<string | undefined>()
  readonly queryParamsHandling = input<QueryParamsHandling | null | undefined>()
  readonly state = input<NavigationBehaviorOptions['state']>()
  readonly info = input<NavigationBehaviorOptions['info']>()
  readonly relativeTo = input<ActivatedRoute | null | undefined>()
  readonly preserveFragment = input(false, { transform: booleanAttribute })
  readonly skipLocationChange = input(false, { transform: booleanAttribute })
  readonly replaceUrl = input(false, { transform: booleanAttribute })
  readonly linkHref = input<string | null | undefined>(undefined, { alias: 'href' })

  readonly class = input<ClassValue>('')

  private readonly urlTree = computed(() => {
    const commands = this.routerLink()

    if (!this.router || commands === null || commands === undefined) {
      return null
    }

    if (commands instanceof UrlTree) {
      return commands
    }

    return this.router.createUrlTree(Array.isArray(commands) ? commands : [commands], {
      relativeTo: this.relativeTo() === undefined ? this.activatedRoute : this.relativeTo(),
      queryParams: this.queryParams(),
      fragment: this.fragment(),
      queryParamsHandling: this.queryParamsHandling(),
      preserveFragment: this.preserveFragment(),
    })
  })

  protected readonly resolvedHref = computed(() => {
    if (this.isButtonElement()) {
      return null
    }

    const urlTree = this.urlTree()

    if (!urlTree || !this.router) {
      return this.linkHref()
    }

    const href = this.router.serializeUrl(urlTree)

    return this.locationStrategy ? this.locationStrategy.prepareExternalUrl(href) : href
  })

  protected readonly role = computed(() => (this.isNativeInteractiveElement() ? null : 'link'))
  protected readonly tabIndex = computed(() =>
    this.isNativeInteractiveElement() || !this.hasNavigationTarget() ? null : 0,
  )

  protected readonly classes = computed(() => mergeClasses(breadcrumbLinkVariants(), this.class()))

  protected navigate(event: MouseEvent): boolean {
    const urlTree = this.urlTree()

    if (this.shouldIgnoreMouseEvent(event)) {
      return true
    }

    if (this.router && urlTree) {
      event.preventDefault()
      this.navigateToUrlTree(urlTree)

      return false
    }

    const href = this.linkHref()

    if (href && !this.isNativeInteractiveElement()) {
      event.preventDefault()
      this.navigateToHref(href)

      return false
    }

    return true
  }

  protected activateFromKeyboard(event: KeyboardEvent): boolean {
    if (this.isNativeInteractiveElement() || event.key !== 'Enter' || !this.hasNavigationTarget()) {
      return true
    }

    event.preventDefault()

    const urlTree = this.urlTree()

    if (this.router && urlTree) {
      this.navigateToUrlTree(urlTree)

      return false
    }

    const href = this.linkHref()

    if (href) {
      this.navigateToHref(href)

      return false
    }

    return true
  }

  private navigateToUrlTree(urlTree: UrlTree): void {
    if (!this.router) {
      return
    }

    void this.router.navigateByUrl(urlTree, {
      skipLocationChange: this.skipLocationChange(),
      replaceUrl: this.replaceUrl(),
      state: this.state(),
      info: this.info(),
    })
  }

  private navigateToHref(href: string): void {
    this.elementRef.nativeElement.ownerDocument.defaultView?.location.assign(href)
  }

  private shouldIgnoreMouseEvent(event: MouseEvent): boolean {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.metaKey
    ) {
      return true
    }

    const target = (event.currentTarget as HTMLElement | null)?.getAttribute('target')

    return Boolean(target && target !== '_self')
  }

  private hasNavigationTarget(): boolean {
    return this.urlTree() !== null || Boolean(this.linkHref())
  }

  private isNativeInteractiveElement(): boolean {
    return this.isAnchorElement() || this.isButtonElement()
  }

  private isAnchorElement(): boolean {
    return this.elementRef.nativeElement.tagName.toLowerCase() === 'a'
  }

  private isButtonElement(): boolean {
    return this.elementRef.nativeElement.tagName.toLowerCase() === 'button'
  }
}

@Component({
  selector: 'ui-breadcrumb-separator, [ui-breadcrumb-separator]',
  imports: [NgIcon],
  template: `
    <ng-content>
      <ng-icon name="lucideChevronRight" class="rtl:rotate-180" />
    </ng-content>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideChevronRight })],
  host: {
    'data-slot': 'breadcrumb-separator',
    '[class]': 'classes()',
    'aria-hidden': 'true',
    role: 'presentation',
  },
  exportAs: 'uiBreadcrumbSeparator',
})
export class UiBreadcrumbSeparator {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(breadcrumbSeparatorVariants(), this.class()))
}

@Component({
  selector: 'ui-breadcrumb-item, [ui-breadcrumb-item]',
  imports: [
    UiStringTemplateOutlet,
    NgIcon,
    UiBreadcrumbLink,
    UiBreadcrumbPage,
    UiBreadcrumbSeparator,
  ],
  template: `
    <ng-template #itemContent><ng-content /></ng-template>

    @if (hasComposedContent()) {
      <ng-container *uiStringTemplateOutlet="itemContent" />
    } @else if (isLast()) {
      <span ui-breadcrumb-page>
        <ng-container *uiStringTemplateOutlet="itemContent" />
      </span>
    } @else {
      <a
        ui-breadcrumb-link
        class="flex items-center gap-1.5"
        [routerLink]="routerLink()"
        [queryParams]="queryParams()"
        [fragment]="fragment()"
        [queryParamsHandling]="queryParamsHandling()"
        [state]="state()"
        [info]="info()"
        [relativeTo]="relativeTo()"
        [preserveFragment]="preserveFragment()"
        [skipLocationChange]="skipLocationChange()"
        [replaceUrl]="replaceUrl()"
      >
        <ng-container *uiStringTemplateOutlet="itemContent" />
      </a>
    }

    @if (shouldRenderSeparator()) {
      <span ui-breadcrumb-separator>
        @if (isTemplate(separator())) {
          <ng-container *uiStringTemplateOutlet="separator()" />
        } @else if (separator()) {
          {{ separator() }}
        } @else {
          <ng-icon name="lucideChevronRight" class="rtl:rotate-180" />
        }
      </span>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideChevronRight })],
  host: {
    'data-slot': 'breadcrumb-item',
    role: 'listitem',
    '[class]': 'classes()',
  },
  exportAs: 'uiBreadcrumbItem',
})
export class UiBreadcrumbItem {
  private readonly breadcrumbComponent = inject(UiBreadcrumb)

  private readonly ellipsis = contentChild(UiBreadcrumbEllipsis)
  private readonly link = contentChild(UiBreadcrumbLink)
  private readonly page = contentChild(UiBreadcrumbPage)
  readonly routerLink = input<BreadcrumbRouterLink>([])
  readonly queryParams = input<Params | null | undefined>()
  readonly fragment = input<string | undefined>()
  readonly queryParamsHandling = input<QueryParamsHandling | null | undefined>()
  readonly state = input<NavigationBehaviorOptions['state']>()
  readonly info = input<NavigationBehaviorOptions['info']>()
  readonly relativeTo = input<ActivatedRoute | null | undefined>()
  readonly preserveFragment = input(false, { transform: booleanAttribute })
  readonly skipLocationChange = input(false, { transform: booleanAttribute })
  readonly replaceUrl = input(false, { transform: booleanAttribute })

  readonly class = input<ClassValue>('')

  protected readonly separator = computed(() => this.breadcrumbComponent.separator())
  protected readonly isLast = computed<boolean>(() => this === this.breadcrumbComponent.items().at(-1))
  protected readonly hasComposedContent = computed<boolean>(
    () => this.ellipsis() !== undefined || this.link() !== undefined || this.page() !== undefined,
  )

  protected readonly shouldRenderSeparator = computed<boolean>(
    () => !this.isLast() && !this.breadcrumbComponent.hasManualSeparators(),
  )

  protected readonly classes = computed(() => mergeClasses(breadcrumbItemVariants(), this.class()))

  protected isTemplate(value: string | TemplateRef<void>): value is TemplateRef<void> {
    return value instanceof TemplateRef
  }
}

@Component({
  selector: 'ui-breadcrumb, [ui-breadcrumb]',
  template: `
    <nav [attr.aria-label]="label()" [class]="navClasses()">
      <ol [class]="listClasses()">
        <ng-content />
      </ol>
    </nav>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  exportAs: 'uiBreadcrumb',
})
export class UiBreadcrumb {
  readonly label = input('breadcrumb')
  readonly size = input<UiBreadcrumbSize>('md')
  readonly align = input<UiBreadcrumbAlign>('start')
  readonly wrap = input<UiBreadcrumbWrap>('wrap')
  readonly separator = input<string | TemplateRef<void>>('')

  readonly class = input<ClassValue>('')

  readonly items = contentChildren(UiBreadcrumbItem)
  readonly separators = contentChildren(UiBreadcrumbSeparator)

  readonly hasManualSeparators = computed(() => this.separators().length > 0)

  protected readonly navClasses = computed(() =>
    mergeClasses(breadcrumbVariants({ size: this.size() }), this.class()),
  )

  protected readonly listClasses = computed(() =>
    breadcrumbListVariants({ align: this.align(), wrap: this.wrap() }),
  )
}
