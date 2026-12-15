import { Directionality }          from '@angular/cdk/bidi'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { DestroyRef }              from '@angular/core'
import { ElementRef }              from '@angular/core'
import { NgZone }                  from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { booleanAttribute }        from '@angular/core'
import { computed }                from '@angular/core'
import { effect }                  from '@angular/core'
import { inject }                  from '@angular/core'
import { input }                   from '@angular/core'
import { mergeClasses }            from '@newt-js/ui/core'
import { NgIcon }                  from '@ng-icons/core'
import { provideIcons }            from '@ng-icons/core'
import { lucideCircleCheck }       from '@ng-icons/lucide'
import { lucideInfo }              from '@ng-icons/lucide'
import { lucideLoader2 }           from '@ng-icons/lucide'
import { lucideOctagonX }          from '@ng-icons/lucide'
import { lucideTriangleAlert }     from '@ng-icons/lucide'
import type { ClassValue }         from 'clsx'
import { NgxSonnerToaster }        from 'ngx-sonner'
import type { ToasterProps }       from 'ngx-sonner'
import { toastState }              from 'ngx-sonner'
// --------------------------------------------------------
import { sonnerVariants }          from './sonner.variants'

export type UiSonnerPosition =
  'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right'

const DEFAULT_STYLE: Record<string, string> = {
  '--normal-bg': 'var(--ui-popover)',
  '--normal-text': 'var(--ui-popover-foreground)',
  '--normal-border': 'var(--ui-border)',
  '--border-radius': 'var(--ui-radius)',
  // Sonner's own 24px viewport offset (ngx-sonner defaults to 32px).
  '--offset': '24px',
}

const DEFAULT_TOAST_OPTIONS: ToasterProps['toastOptions'] = {
  classes: {
    toast: 'cn-toast',
    // Sonner's description grey (#3f3f3f) on a light toast; the foreground colour on a dark one.
    description: 'text-[#3f3f3f] dark:text-popover-foreground',
  },
}

@Component({
  selector: 'ui-sonner',
  imports: [NgIcon, NgxSonnerToaster],
  template: `
    <ngx-sonner-toaster
      [theme]="theme()"
      [class]="classes()"
      [style]="resolvedStyle()"
      [position]="position()"
      [richColors]="richColors()"
      [expand]="expand()"
      [duration]="duration()"
      [visibleToasts]="visibleToasts()"
      [closeButton]="closeButton()"
      [toastOptions]="resolvedToastOptions()"
      [dir]="resolvedDir()"
    >
      <ng-icon loading-icon name="lucideLoader2" class="size-4 [&>svg]:animate-spin" />
      <ng-icon success-icon name="lucideCircleCheck" class="size-4" />
      <ng-icon error-icon name="lucideOctagonX" class="size-4" />
      <ng-icon warning-icon name="lucideTriangleAlert" class="size-4" />
      <ng-icon info-icon name="lucideInfo" class="size-4" />
    </ngx-sonner-toaster>
  `,
  styles: `
    /* The toaster inside is fixed, so the popover host is a zero-sized anchor that never paints nor takes
       pointer events. */

    ui-sonner[popover] {
      position: fixed;
      inset: auto;
      display: block;
      width: 0;
      height: 0;
      max-width: none;
      max-height: none;
      margin: 0;
      border: 0;
      padding: 0;
      overflow: visible;
      background: transparent;
      color: inherit;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideCircleCheck, lucideInfo, lucideLoader2, lucideOctagonX, lucideTriangleAlert })],
  host: {
    'data-slot': 'sonner',
  },
  exportAs: 'uiSonner',
})
export class UiSonner {
  readonly class = input<ClassValue>('')
  readonly theme = input<'light' | 'dark' | 'system'>('system')
  readonly position = input<UiSonnerPosition>('top-center')
  readonly richColors = input<boolean>(false)
  readonly expand = input<boolean>(false)
  readonly duration = input<number>(4000)
  readonly visibleToasts = input<number>(3)
  readonly closeButton = input<boolean>(false)
  readonly toastOptions = input<ToasterProps['toastOptions']>()
  readonly style = input<Record<string, string>>()
  readonly dir = input<'ltr' | 'rtl' | 'auto'>('auto')
  /** Renders in the native top layer, so toasts stay above dialogs, drawers and sheets whatever their `z-index`. */
  readonly topLayer = input(true, { transform: booleanAttribute })

  private readonly directionality = inject(Directionality, { optional: true })

  /** `auto` follows the CDK `Directionality` at the toaster's injection point (the `<html dir>` or a `Dir` subtree). */
  protected readonly resolvedDir = computed<'ltr' | 'rtl' | 'auto'>(() => {
    const dir = this.dir()
    return dir === 'auto' ? (this.directionality?.valueSignal() ?? 'auto') : dir
  })

  protected readonly classes = computed(() => mergeClasses(sonnerVariants(), this.class()))
  protected readonly resolvedStyle = computed(() => ({ ...DEFAULT_STYLE, ...(this.style() ?? {}) }))
  protected readonly resolvedToastOptions = computed<ToasterProps['toastOptions']>(() => {
    const provided = this.toastOptions()
    if (!provided) {
      return DEFAULT_TOAST_OPTIONS
    }
    return {
      ...DEFAULT_TOAST_OPTIONS,
      ...provided,
      classes: { ...DEFAULT_TOAST_OPTIONS.classes, ...(provided.classes ?? {}) },
    }
  })

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly zone = inject(NgZone)
  private readonly supportsTopLayer = typeof this.host.showPopover === 'function'

  constructor() {
    effect(() => {
      // The top layer stacks by promotion order: re-promote on every change of the list to stay above later overlays.
      toastState.toasts()

      if (this.topLayer() && this.supportsTopLayer) {
        this.promote()
      } else {
        this.demote()
      }
    })

    if (this.supportsTopLayer) {
      this.zone.runOutsideAngular(() => {
        // Anything entering the top layer (a dialog opened under a toast) would paint above the toaster.
        this.host.ownerDocument.addEventListener('toggle', this.onDocumentToggle, true)
      })

      inject(DestroyRef).onDestroy(() =>
        this.host.ownerDocument.removeEventListener('toggle', this.onDocumentToggle, true),
      )
    }
  }

  private readonly onDocumentToggle = (event: Event) => {
    const isOpening = (event as Event & { newState?: string }).newState === 'open'

    if (isOpening && event.target !== this.host && this.topLayer() && toastState.toasts().length > 0) {
      this.promote()
    }
  }

  private promote(): void {
    this.host.setAttribute('popover', 'manual')

    // `showPopover()` does nothing on an open popover, so it is closed first to move back to the front.
    try {
      this.host.hidePopover()
    } catch {
      // Not open yet.
    }

    try {
      this.host.showPopover()
    } catch {
      // Not in the document yet: drop the attribute, so the closed-popover UA styles do not hide the toaster. The
      // next toast promotes it again.

      this.host.removeAttribute('popover')
    }
  }

  private demote(): void {
    if (!this.host.hasAttribute('popover')) {
      return
    }

    try {
      this.host.hidePopover()
    } catch {
      // Already hidden or disconnected.
    }

    this.host.removeAttribute('popover')
  }
}
