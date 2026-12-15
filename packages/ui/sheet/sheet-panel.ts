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
import type { UiSheetVariants }    from './sheet.variants'
import { sheetVariants }           from './sheet.variants'

/** How long the enter and leave transitions run, in ms. Mirrors the CSS. */
export const SHEET_DURATION = 200

export type UiSheetSide = NonNullable<UiSheetVariants['side']>
export type UiSheetSize = NonNullable<UiSheetVariants['size']>

/**
 * The sliding panel of a sheet: side and size, enter and leave transitions, focus trap and corner
 * close button. Shared by `ui-sheet` and the container `UiSheetService` attaches.
 *
 * @internal Compose `ui-sheet` instead.
 */
@Component({
  selector: 'ui-sheet-panel',
  imports: [UiButton, NgIcon],
  template: `
    @if (closable()) {
      <button
        type="button"
        data-testid="ui-close-header-button"
        data-slot="sheet-close"
        ui-button
        variant="ghost"
        size="icon-sm"
        class="absolute end-3 top-3"
        (click)="closeRequested.emit()"
      >
        <ng-icon name="lucideX" class="size-4!" />
        <span class="sr-only">Close</span>
      </button>
    }
    <ng-content />
  `,
  styles: `
    ui-sheet-panel {
      --ui-sheet-duration: 200ms;
      opacity: 1;
      translate: 0 0;
      transition:
        opacity var(--ui-sheet-duration) ease-in-out,
        translate var(--ui-sheet-duration) ease-in-out;
    }

    @starting-style {
      ui-sheet-panel[data-side='right'] {
        opacity: 0;
        translate: 2.5rem 0;
      }
      ui-sheet-panel[data-side='left'] {
        opacity: 0;
        translate: -2.5rem 0;
      }
      ui-sheet-panel[data-side='top'] {
        opacity: 0;
        translate: 0 -2.5rem;
      }
      ui-sheet-panel[data-side='bottom'] {
        opacity: 0;
        translate: 0 2.5rem;
      }
    }

    ui-sheet-panel[data-state='closed'][data-side='right'] {
      opacity: 0;
      translate: 2.5rem 0;
    }
    ui-sheet-panel[data-state='closed'][data-side='left'] {
      opacity: 0;
      translate: -2.5rem 0;
    }
    ui-sheet-panel[data-state='closed'][data-side='top'] {
      opacity: 0;
      translate: 0 -2.5rem;
    }
    ui-sheet-panel[data-state='closed'][data-side='bottom'] {
      opacity: 0;
      translate: 0 2.5rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideX })],
  host: {
    'data-slot': 'sheet-content',
    role: 'dialog',
    'aria-modal': 'true',
    tabindex: '-1',
    '[attr.data-side]': 'side()',
    '[attr.data-state]': 'state()',
    '[attr.aria-labelledby]': 'ariaLabelledBy()',
    '[attr.aria-describedby]': 'ariaDescribedBy()',
    '[class]': 'classes()',
    '[style.width]': 'width() || null',
    '[style.height]': 'height() || null',
    '[style.--ui-sheet-duration.ms]': 'duration()',
  },
  exportAs: 'uiSheetPanel',
})
export class UiSheetPanel {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef)
  private readonly focusTrapFactory = inject(FocusTrapFactory)
  private readonly destroyRef = inject(DestroyRef)

  /** Edge of the screen the sheet slides from. */
  readonly side = input<UiSheetSide>('right')
  /** Preset width (left/right) or height (top/bottom). Ignored once `width` or `height` is set. */
  readonly size = input<UiSheetSize>('default')
  /** Explicit width, for left/right sheets. */
  readonly width = input<string | undefined>(undefined)
  /** Explicit height, for top/bottom sheets. */
  readonly height = input<string | undefined>(undefined)
  /** Renders the close button in the top corner on the inline-end side. */
  readonly closable = input(true, { transform: booleanAttribute })
  /** How long the enter and leave transitions run, in ms. */
  readonly duration = input(SHEET_DURATION)
  /** `closed` plays the leave transition; the owner disposes the overlay once it ends. */
  readonly state = input<'open' | 'closed'>('open')
  readonly ariaLabelledBy = input<string | null>(null)
  readonly ariaDescribedBy = input<string | null>(null)
  readonly class = input<ClassValue>('')

  /** The corner close button was pressed. */
  readonly closeRequested = output<void>()

  protected readonly classes = computed(() => {
    const size = this.width() || this.height() ? 'custom' : this.size()
    return mergeClasses(sheetVariants({ side: this.side(), size }), this.class())
  })

  constructor() {
    afterNextRender(() => {
      const trap = this.focusTrapFactory.create(this.host.nativeElement)
      void trap.focusInitialElementWhenReady()
      this.destroyRef.onDestroy(() => trap.destroy())
    })
  }
}
