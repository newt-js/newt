import { A11yModule }                    from '@angular/cdk/a11y'
import { NgTemplateOutlet }              from '@angular/common'
import { ChangeDetectionStrategy }       from '@angular/core'
import { Component }                     from '@angular/core'
import type { OnInit }                   from '@angular/core'
import { ViewEncapsulation }             from '@angular/core'
import { booleanAttribute }              from '@angular/core'
import { computed }                      from '@angular/core'
import { effect }                        from '@angular/core'
import { inject }                        from '@angular/core'
import { input }                         from '@angular/core'
import { output }                        from '@angular/core'
import { NgIcon }                        from '@ng-icons/core'
import { provideIcons }                  from '@ng-icons/core'
import { lucidePanelLeft }               from '@ng-icons/lucide'
import type { ClassValue }               from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                  from '../../utils/merge-classes'
import { buttonVariants }                from '../button/button.variants'
import { UI_SIDEBAR_WIDTH }              from './sidebar.constants'
import { UI_SIDEBAR_WIDTH_ICON }         from './sidebar.constants'
import { UI_SIDEBAR_WIDTH_MOBILE }       from './sidebar.constants'
import { UiSidebarService }              from './sidebar.service'
import type { UiSidebarCollapsible }     from './sidebar.variants'
import type { UiSidebarSide }            from './sidebar.variants'
import type { UiSidebarVariant }         from './sidebar.variants'
import { sidebarContainerVariants }      from './sidebar.variants'
import { sidebarGapVariants }            from './sidebar.variants'
import { sidebarInnerVariants }          from './sidebar.variants'
import { sidebarInsetVariants }          from './sidebar.variants'
import { sidebarMobileBackdropVariants } from './sidebar.variants'
import { sidebarMobileVariants }         from './sidebar.variants'
import { sidebarNoneVariants }           from './sidebar.variants'
import { sidebarRailVariants }           from './sidebar.variants'
import { sidebarRootVariants }           from './sidebar.variants'
import { sidebarTriggerVariants }        from './sidebar.variants'
import { sidebarWrapperVariants }        from './sidebar.variants'

@Component({
  selector: 'ui-sidebar-provider',
  template: `
    <ng-content />
  `,
  providers: [UiSidebarService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-wrapper',
    '[class]': 'classes()',
    '[style]': 'hostStyle()',
    '(document:keydown.control.b)': 'onKeyboardShortcut($event)',
    '(document:keydown.meta.b)': 'onKeyboardShortcut($event)',
  },
  exportAs: 'uiSidebarProvider',
})
export class UiSidebarProvider implements OnInit {
  readonly sidebarService = inject(UiSidebarService)

  /**
   * Initial open state. Left unset, the persisted cookie decides, falling back to open. Set, it wins over the cookie
   * and the provider stops writing it.
   */
  readonly defaultOpen = input<boolean | undefined, unknown>(undefined, {
    transform: value => (value === undefined ? undefined : booleanAttribute(value)),
  })

  /** When set, the provider is controlled: `setOpen` only reports through `openChange`. */
  readonly open = input<boolean | undefined>(undefined)
  readonly class = input<ClassValue>('')
  /** Extra inline style. Declared after the width variables, so it can override them. */
  readonly style = input<string>('')

  readonly openChange = output<boolean>()

  protected readonly classes = computed(() => mergeClasses(sidebarWrapperVariants(), this.class()))

  // Inline on the host, so a global `--sidebar-width` on the page cannot win inside the provider.
  protected readonly hostStyle = computed(() =>
    [`--sidebar-width: ${UI_SIDEBAR_WIDTH}`, `--sidebar-width-icon: ${UI_SIDEBAR_WIDTH_ICON}`, this.style()]
      .filter(Boolean)
      .join('; '),
  )

  constructor() {
    this.sidebarService.onOpenChange = open => this.openChange.emit(open)

    effect(() => {
      this.sidebarService.controlledOpen.set(this.open())
    })
  }

  // Inputs are only bound after construction, so the default has to be read here.
  ngOnInit(): void {
    this.sidebarService.applyDefaultOpen(this.defaultOpen())
  }

  protected onKeyboardShortcut(event: Event): void {
    event.preventDefault()
    this.sidebarService.toggleSidebar()
  }
}

@Component({
  selector: 'ui-sidebar',
  imports: [A11yModule, NgTemplateOutlet],
  template: `
    <ng-template #projected>
      <ng-content />
    </ng-template>

    @if (collapsible() === 'none') {
      <ng-container [ngTemplateOutlet]="projected" />
    } @else if (sidebarService.isMobile()) {
      <!-- Both parts stay mounted so the drawer animates out as well as in; inert keeps the closed drawer out
           of the tab order and the accessibility tree. The backdrop is a button: it dismisses. -->

      <button
        type="button"
        data-slot="sidebar-backdrop"
        tabindex="-1"
        aria-label="Close Sidebar"
        [class]="backdropClasses()"
        [attr.data-state]="mobileState()"
        [attr.inert]="sidebarService.openMobile() ? null : ''"
        (click)="sidebarService.setOpenMobile(false)"
      ></button>

      <div
        data-sidebar="sidebar"
        data-mobile="true"
        role="dialog"
        aria-modal="true"
        aria-label="Sidebar"
        cdkTrapFocusAutoCapture
        [cdkTrapFocus]="sidebarService.openMobile()"
        [attr.data-state]="mobileState()"
        [attr.data-side]="side()"
        [attr.inert]="sidebarService.openMobile() ? null : ''"
        [class]="mobileClasses()"
        [style]="mobileStyle"
      >
        <div class="flex size-full flex-col">
          <ng-container [ngTemplateOutlet]="projected" />
        </div>
      </div>
    } @else {
      <div data-slot="sidebar-gap" [class]="gapClasses()"></div>

      <div data-slot="sidebar-container" [class]="containerClasses()">
        <div data-sidebar="sidebar" data-slot="sidebar-inner" [class]="innerClasses()">
          <ng-container [ngTemplateOutlet]="projected" />
        </div>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar',
    '[class]': 'hostClasses()',
    '[attr.dir]': 'dir() ?? null',
    '[attr.data-state]': 'isDesktop() ? sidebarService.state() : null',
    '[attr.data-collapsible]': 'isDesktop() ? desktopCollapsible() : null',
    '[attr.data-variant]': 'isDesktop() ? variant() : null',
    '[attr.data-side]': 'isDesktop() ? side() : null',
    '(document:keydown.escape)': 'onEscape()',
  },
  exportAs: 'uiSidebar',
})
export class UiSidebar {
  readonly sidebarService = inject(UiSidebarService)

  readonly side = input<UiSidebarSide>('left')
  readonly variant = input<UiSidebarVariant>('sidebar')
  readonly collapsible = input<UiSidebarCollapsible>('offcanvas')
  readonly class = input<ClassValue>('')
  readonly dir = input<'ltr' | 'rtl' | undefined>(undefined)

  protected readonly mobileStyle = `--sidebar-width: ${UI_SIDEBAR_WIDTH_MOBILE}`

  protected readonly isDesktop = computed(() => this.collapsible() !== 'none' && !this.sidebarService.isMobile())

  /** Empty while expanded: every `group-data-[collapsible=…]` class relies on it. */

  protected readonly desktopCollapsible = computed(() =>
    this.sidebarService.state() === 'collapsed' ? this.collapsible() : '',
  )

  protected readonly hostClasses = computed(() => {
    if (this.collapsible() === 'none') {
      return mergeClasses(sidebarNoneVariants(), this.class())
    }

    // The mobile drawer is positioned fixed, so the host must not introduce a box of its own.
    return this.sidebarService.isMobile() ? 'contents' : sidebarRootVariants()
  })

  protected readonly mobileState = computed(() => (this.sidebarService.openMobile() ? 'open' : 'closed'))

  protected readonly backdropClasses = computed(() => sidebarMobileBackdropVariants())

  protected readonly mobileClasses = computed(() =>
    mergeClasses(sidebarMobileVariants({ side: this.side() }), this.class()),
  )

  protected readonly gapClasses = computed(() => sidebarGapVariants({ variant: this.variant() }))

  protected readonly containerClasses = computed(() =>
    mergeClasses(sidebarContainerVariants({ side: this.side(), variant: this.variant() }), this.class()),
  )

  protected readonly innerClasses = computed(() => sidebarInnerVariants())

  protected onEscape(): void {
    if (this.sidebarService.openMobile()) {
      this.sidebarService.setOpenMobile(false)
    }
  }
}

@Component({
  selector: 'button[ui-sidebar-trigger]',
  imports: [NgIcon],
  template: `
    <ng-icon name="lucidePanelLeft" class="rtl:rotate-180" />
    <span class="sr-only">Toggle Sidebar</span>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucidePanelLeft })],
  host: {
    'data-slot': 'sidebar-trigger',
    'data-sidebar': 'trigger',
    type: 'button',
    '[class]': 'classes()',
    '(click)': 'sidebarService.toggleSidebar()',
  },
  exportAs: 'uiSidebarTrigger',
})
export class UiSidebarTrigger {
  readonly sidebarService = inject(UiSidebarService)

  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() =>
    mergeClasses(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), sidebarTriggerVariants(), this.class()),
  )
}

@Component({
  selector: 'button[ui-sidebar-rail]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-rail',
    'data-sidebar': 'rail',
    type: 'button',
    tabindex: '-1',
    'aria-label': 'Toggle Sidebar',
    title: 'Toggle Sidebar',
    '[class]': 'classes()',
    '(click)': 'sidebarService.toggleSidebar()',
  },
  exportAs: 'uiSidebarRail',
})
export class UiSidebarRail {
  readonly sidebarService = inject(UiSidebarService)

  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(sidebarRailVariants(), this.class()))
}

@Component({
  selector: 'ui-sidebar-inset, main[ui-sidebar-inset]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-inset',
    '[class]': 'classes()',
  },
  exportAs: 'uiSidebarInset',
})
export class UiSidebarInset {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(sidebarInsetVariants(), this.class()))
}
