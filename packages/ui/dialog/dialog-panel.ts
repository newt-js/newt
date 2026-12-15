import { FocusTrapFactory }        from '@angular/cdk/a11y'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { DestroyRef }              from '@angular/core'
import { ElementRef }              from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { afterNextRender }         from '@angular/core'
import { booleanAttribute }        from '@angular/core'
import { computed }                from '@angular/core'
import { inject }                  from '@angular/core'
import { input }                   from '@angular/core'
import { output }                  from '@angular/core'
import { UiButton }                from '@newt-js/ui/button'
import { mergeClasses }            from '@newt-js/ui/core'
import { NgIcon }                  from '@ng-icons/core'
import { provideIcons }            from '@ng-icons/core'
import { lucideX }                 from '@ng-icons/lucide'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { dialogVariants }          from './dialog.variants'

/** How long the enter and leave transitions run, in ms. Mirrors the CSS. */
export const DIALOG_DURATION = 100

/**
 * The panel of a dialog: enter and leave transitions, focus trap and corner close button. Shared by
 * `ui-dialog` and the container `UiDialogService` attaches.
 *
 * @internal Compose `ui-dialog` instead.
 */
@Component({
  selector: 'ui-dialog-panel',
  imports: [UiButton, NgIcon],
  template: `
    <ng-content />
    @if (closable()) {
      <button
        type="button"
        data-testid="ui-close-header-button"
        data-slot="dialog-close"
        ui-button
        variant="ghost"
        size="icon-sm"
        class="cn-dialog-close"
        (click)="closeRequested.emit()"
      >
        <ng-icon name="lucideX" class="size-4!" />
        <span class="sr-only">Close</span>
      </button>
    }
  `,
  styles: `
    ui-dialog-panel {
      --ui-dialog-duration: 100ms;
      opacity: 1;
      transform: scale(1);
      transition:
        opacity var(--ui-dialog-duration) ease-out,
        transform var(--ui-dialog-duration) ease-out;
    }

    @starting-style {
      ui-dialog-panel {
        opacity: 0;
        transform: scale(0.9);
      }
    }

    ui-dialog-panel[data-state='closed'] {
      opacity: 0;
      transform: scale(0.9);
      transition:
        opacity var(--ui-dialog-duration) ease-in,
        transform var(--ui-dialog-duration) ease-in;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideX })],
  host: {
    'data-slot': 'dialog-content',
    role: 'dialog',
    'aria-modal': 'true',
    tabindex: '-1',
    '[attr.data-state]': 'state()',
    '[attr.aria-labelledby]': 'ariaLabelledBy()',
    '[attr.aria-describedby]': 'ariaDescribedBy()',
    '[class]': 'classes()',
    '[style.width]': 'width() || null',
    '[style.--ui-dialog-duration.ms]': 'duration()',
  },
  exportAs: 'uiDialogPanel',
})
export class UiDialogPanel {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef)
  private readonly focusTrapFactory = inject(FocusTrapFactory)
  private readonly destroyRef = inject(DestroyRef)

  /** Renders the close button in the top corner on the inline-end side. */
  readonly closable = input(true, { transform: booleanAttribute })
  /** Explicit width; leave unset for the responsive default. */
  readonly width = input<string | undefined>(undefined)
  /** How long the enter and leave transitions run, in ms. */
  readonly duration = input(DIALOG_DURATION)
  /** `closed` plays the leave transition; the owner disposes the overlay once it ends. */
  readonly state = input<'open' | 'closed'>('open')
  readonly ariaLabelledBy = input<string | null>(null)
  readonly ariaDescribedBy = input<string | null>(null)
  readonly class = input<ClassValue>('')

  /** The corner close button was pressed. */
  readonly closeRequested = output<void>()

  protected readonly classes = computed(() => mergeClasses(dialogVariants(), this.class()))

  constructor() {
    afterNextRender(() => {
      const trap = this.focusTrapFactory.create(this.host.nativeElement)
      void trap.focusInitialElementWhenReady()
      this.destroyRef.onDestroy(() => trap.destroy())
    })
  }
}
