import { FocusTrapFactory }        from '@angular/cdk/a11y'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { DestroyRef }              from '@angular/core'
import { ElementRef }              from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { afterNextRender }         from '@angular/core'
import { computed }                from '@angular/core'
import { inject }                  from '@angular/core'
import { input }                   from '@angular/core'
import { mergeClasses }            from '@newt-js/ui/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import type { UiAlertDialogSize }  from './alert-dialog.variants'
import { alertDialogVariants }     from './alert-dialog.variants'

/** How long the enter and leave transitions run, in ms. Mirrors the CSS. */
export const ALERT_DIALOG_DURATION = 100

/**
 * The panel of an alert dialog: size, enter and leave transitions and focus trap. Shared by
 * `ui-alert-dialog` and the container `UiAlertDialogService` attaches.
 *
 * @internal Compose `ui-alert-dialog` instead.
 */
@Component({
  selector: 'ui-alert-dialog-panel',
  template: `
    <ng-content />
  `,
  styles: `
    ui-alert-dialog-panel {
      --ui-alert-dialog-duration: 100ms;
      opacity: 1;
      transform: scale(1);
      transition:
        opacity var(--ui-alert-dialog-duration) ease-out,
        transform var(--ui-alert-dialog-duration) ease-out;
    }

    @starting-style {
      ui-alert-dialog-panel {
        opacity: 0;
        transform: scale(0.9);
      }
    }

    ui-alert-dialog-panel[data-state='closed'] {
      opacity: 0;
      transform: scale(0.9);
      transition:
        opacity var(--ui-alert-dialog-duration) ease-in,
        transform var(--ui-alert-dialog-duration) ease-in;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'alert-dialog-content',
    role: 'alertdialog',
    'aria-modal': 'true',
    tabindex: '-1',
    '[attr.data-size]': 'size()',
    '[attr.data-state]': 'state()',
    '[attr.aria-labelledby]': 'ariaLabelledBy()',
    '[attr.aria-describedby]': 'ariaDescribedBy()',
    '[class]': 'classes()',
    '[style.width]': 'width() || null',
    '[style.--ui-alert-dialog-duration.ms]': 'duration()',
  },
  exportAs: 'uiAlertDialogPanel',
})
export class UiAlertDialogPanel {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef)
  private readonly focusTrapFactory = inject(FocusTrapFactory)
  private readonly destroyRef = inject(DestroyRef)

  /** Visual size. `default` widens on sm+ and lays media and title side by side; `sm` stays compact and centered. */
  readonly size = input<UiAlertDialogSize>('default')
  /** Explicit width; leave unset for the size preset. */
  readonly width = input<string | undefined>(undefined)
  /** How long the enter and leave transitions run, in ms. */
  readonly duration = input(ALERT_DIALOG_DURATION)
  /** `closed` plays the leave transition; the owner disposes the overlay once it ends. */
  readonly state = input<'open' | 'closed'>('open')
  readonly ariaLabelledBy = input<string | null>(null)
  readonly ariaDescribedBy = input<string | null>(null)
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(alertDialogVariants({ size: this.size() }), this.class()))

  constructor() {
    afterNextRender(() => {
      const trap = this.focusTrapFactory.create(this.host.nativeElement)
      void trap.focusInitialElementWhenReady()
      this.destroyRef.onDestroy(() => trap.destroy())
    })
  }
}
