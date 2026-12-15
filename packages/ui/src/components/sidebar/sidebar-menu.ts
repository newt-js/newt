import { Directionality }                  from '@angular/cdk/bidi'
import { Overlay }                         from '@angular/cdk/overlay'
import { OverlayPositionBuilder }          from '@angular/cdk/overlay'
import type { OverlayRef }                 from '@angular/cdk/overlay'
import { ComponentPortal }                 from '@angular/cdk/portal'
import { isPlatformBrowser }               from '@angular/common'
import { ChangeDetectionStrategy }         from '@angular/core'
import { Component }                       from '@angular/core'
import type { ComponentRef }               from '@angular/core'
import { DestroyRef }                      from '@angular/core'
import { ElementRef }                      from '@angular/core'
import { PLATFORM_ID }                     from '@angular/core'
import type { TemplateRef }                from '@angular/core'
import { ViewEncapsulation }               from '@angular/core'
import { booleanAttribute }                from '@angular/core'
import { computed }                        from '@angular/core'
import { inject }                          from '@angular/core'
import { input }                           from '@angular/core'
import type { ClassValue }                 from 'clsx'
// --------------------------------------------------------
import { UiId }                            from '../../core'
import { mergeClasses }                    from '../../utils/merge-classes'
import { UiSkeleton }                      from '../skeleton/skeleton'
import { UiTooltipContent }                from '../tooltip/tooltip'
import { getTooltipPosition }              from '../tooltip/tooltip-positions'
import { UiSidebarService }                from './sidebar.service'
import type { UiSidebarMenuButtonSize }    from './sidebar.variants'
import type { UiSidebarMenuButtonVariant } from './sidebar.variants'
import type { UiSidebarMenuSubButtonSize } from './sidebar.variants'
import { sidebarMenuActionVariants }       from './sidebar.variants'
import { sidebarMenuBadgeVariants }        from './sidebar.variants'
import { sidebarMenuButtonVariants }       from './sidebar.variants'
import { sidebarMenuItemVariants }         from './sidebar.variants'
import { sidebarMenuSkeletonVariants }     from './sidebar.variants'
import { sidebarMenuSubButtonVariants }    from './sidebar.variants'
import { sidebarMenuSubItemVariants }      from './sidebar.variants'
import { sidebarMenuSubVariants }          from './sidebar.variants'
import { sidebarMenuVariants }             from './sidebar.variants'

// Skeleton rows take their width from their id, not at random: varied across rows, and the same on the server and
// in the client.
const SKELETON_WIDTHS = ['72%', '58%', '85%', '64%', '78%', '51%', '90%', '67%']

/** Object form of `tooltip`. */
export interface UiSidebarMenuButtonTooltip {
  content: string | TemplateRef<void>
  /** Force the tooltip visible (`false`) or suppressed (`true`), regardless of the sidebar state. */
  hidden?: boolean
}

@Component({
  selector: 'ul[ui-sidebar-menu]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-menu',
    'data-sidebar': 'menu',
    '[class]': 'classes()',
  },
  exportAs: 'uiSidebarMenu',
})
export class UiSidebarMenu {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(sidebarMenuVariants(), this.class()))
}

@Component({
  selector: 'li[ui-sidebar-menu-item]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-menu-item',
    'data-sidebar': 'menu-item',
    '[class]': 'classes()',
  },
  exportAs: 'uiSidebarMenuItem',
})
export class UiSidebarMenuItem {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(sidebarMenuItemVariants(), this.class()))
}

@Component({
  selector: 'button[ui-sidebar-menu-button], a[ui-sidebar-menu-button]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-menu-button',
    'data-sidebar': 'menu-button',
    '[class]': 'classes()',
    '[attr.data-size]': 'size()',
    '[attr.data-active]': 'active()',
    '(mouseenter)': 'showTooltip()',
    '(mouseleave)': 'hideTooltip()',
    '(focus)': 'showTooltip()',
    '(blur)': 'hideTooltip()',
  },
  exportAs: 'uiSidebarMenuButton',
})
export class UiSidebarMenuButton {
  private readonly sidebarService = inject(UiSidebarService)
  private readonly elementRef = inject(ElementRef<HTMLElement>)
  private readonly overlay = inject(Overlay)
  private readonly overlayPositionBuilder = inject(OverlayPositionBuilder)
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID))
  // Optional: the tooltip overlay takes the direction of the button it points at.
  private readonly directionality = inject(Directionality, { optional: true })

  private overlayRef?: OverlayRef
  private tooltipRef?: ComponentRef<UiTooltipContent>

  readonly variant = input<UiSidebarMenuButtonVariant>('default')
  readonly size = input<UiSidebarMenuButtonSize>('default')
  readonly active = input(false, { transform: booleanAttribute })
  /** Shown only while the sidebar is collapsed on desktop; `{ content, hidden: false }` keeps it on when expanded. */
  readonly tooltip = input<string | TemplateRef<void> | UiSidebarMenuButtonTooltip | null>(null)
  readonly class = input<ClassValue>('')

  protected readonly resolvedTooltip = computed(() => {
    const tooltip = this.tooltip()
    if (!tooltip) {
      return null
    }

    const isCollapsed = this.sidebarService.state() === 'collapsed' && !this.sidebarService.isMobile()
    const isTooltipObject = typeof tooltip === 'object' && 'content' in tooltip
    const hidden = isTooltipObject ? (tooltip.hidden ?? !isCollapsed) : !isCollapsed

    if (hidden) {
      return null
    }

    return isTooltipObject ? tooltip.content : tooltip
  })

  protected readonly classes = computed(() =>
    mergeClasses(sidebarMenuButtonVariants({ variant: this.variant(), size: this.size() }), this.class()),
  )

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.hideTooltip()
      this.overlayRef?.dispose()
    })
  }

  // Not `UiTooltip`: a host binding cannot reach the inputs of a `hostDirectives` entry, so the tooltip could not
  // depend on the sidebar's state. The overlay is driven here, with `UiTooltipContent` for the rendering.

  protected showTooltip(): void {
    if (!this.isBrowser || this.tooltipRef || !this.resolvedTooltip()) {
      return
    }

    const rtl = this.directionality?.value === 'rtl'
    // The tooltip opens on the inner edge of the sidebar: right of a `left` sidebar, left of a `right` one
    // (the natural choice in RTL). `getTooltipPosition` resolves that physical side against the direction.
    const side = this.sidebarSide() === 'right' ? 'left' : 'right'
    const positionStrategy = this.overlayPositionBuilder
      .flexibleConnectedTo(this.elementRef)
      .withPositions([getTooltipPosition(side, 4, rtl)])

    if (this.overlayRef) {
      this.overlayRef.updatePositionStrategy(positionStrategy)
    } else {
      this.overlayRef = this.overlay.create({ positionStrategy })
    }
    this.overlayRef.setDirection(rtl ? 'rtl' : 'ltr')

    this.tooltipRef = this.overlayRef.attach(new ComponentPortal(UiTooltipContent))
    this.tooltipRef.instance.state.set('open')
    this.tooltipRef.instance.setProps(this.resolvedTooltip(), side)
  }

  /** The physical side of the sidebar this button lives in, read from the `data-side` it publishes. */
  private sidebarSide(): 'left' | 'right' {
    const host = (this.elementRef.nativeElement as HTMLElement).closest('[data-slot="sidebar"][data-side]')
    return host?.getAttribute('data-side') === 'right' ? 'right' : 'left'
  }

  protected hideTooltip(): void {
    if (!this.tooltipRef) {
      return
    }

    this.tooltipRef.instance.state.set('closed')
    this.tooltipRef = undefined
    this.overlayRef?.detach()
  }
}

@Component({
  selector: 'button[ui-sidebar-menu-action], a[ui-sidebar-menu-action]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-menu-action',
    'data-sidebar': 'menu-action',
    '[class]': 'classes()',
  },
  exportAs: 'uiSidebarMenuAction',
})
export class UiSidebarMenuAction {
  readonly showOnHover = input(false, { transform: booleanAttribute })
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() =>
    mergeClasses(sidebarMenuActionVariants({ showOnHover: this.showOnHover() }), this.class()),
  )
}

@Component({
  selector: 'ui-sidebar-menu-badge, [ui-sidebar-menu-badge]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-menu-badge',
    'data-sidebar': 'menu-badge',
    '[class]': 'classes()',
  },
  exportAs: 'uiSidebarMenuBadge',
})
export class UiSidebarMenuBadge {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(sidebarMenuBadgeVariants(), this.class()))
}

@Component({
  selector: 'ui-sidebar-menu-skeleton',
  imports: [UiSkeleton],
  template: `
    @if (showIcon()) {
      <ui-skeleton class="cn-sidebar-menu-skeleton-icon" data-sidebar="menu-skeleton-icon" />
    }

    <ui-skeleton
      class="h-4 max-w-(--skeleton-width) flex-1"
      data-sidebar="menu-skeleton-text"
      [style.--skeleton-width]="skeletonWidth()"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-menu-skeleton',
    'data-sidebar': 'menu-skeleton',
    '[class]': 'classes()',
  },
  hostDirectives: [UiId],
  exportAs: 'uiSidebarMenuSkeleton',
})
export class UiSidebarMenuSkeleton {
  private readonly uniqueId = inject(UiId)

  readonly showIcon = input(false, { transform: booleanAttribute })
  readonly class = input<ClassValue>('')

  protected readonly skeletonWidth = computed(() => {
    const sequence = Number(/(\d+)$/.exec(this.uniqueId.id())?.[1] ?? 0)

    return SKELETON_WIDTHS[sequence % SKELETON_WIDTHS.length]
  })

  protected readonly classes = computed(() => mergeClasses(sidebarMenuSkeletonVariants(), this.class()))
}

@Component({
  selector: 'ul[ui-sidebar-menu-sub]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-menu-sub',
    'data-sidebar': 'menu-sub',
    '[class]': 'classes()',
  },
  exportAs: 'uiSidebarMenuSub',
})
export class UiSidebarMenuSub {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(sidebarMenuSubVariants(), this.class()))
}

@Component({
  selector: 'li[ui-sidebar-menu-sub-item]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-menu-sub-item',
    'data-sidebar': 'menu-sub-item',
    '[class]': 'classes()',
  },
  exportAs: 'uiSidebarMenuSubItem',
})
export class UiSidebarMenuSubItem {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(sidebarMenuSubItemVariants(), this.class()))
}

@Component({
  selector: 'a[ui-sidebar-menu-sub-button], button[ui-sidebar-menu-sub-button]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'sidebar-menu-sub-button',
    'data-sidebar': 'menu-sub-button',
    '[class]': 'classes()',
    '[attr.data-size]': 'size()',
    '[attr.data-active]': 'active()',
  },
  exportAs: 'uiSidebarMenuSubButton',
})
export class UiSidebarMenuSubButton {
  readonly size = input<UiSidebarMenuSubButtonSize>('md')
  readonly active = input(false, { transform: booleanAttribute })
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() =>
    mergeClasses(sidebarMenuSubButtonVariants({ size: this.size() }), this.class()),
  )
}
