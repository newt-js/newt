import { ChangeDetectionStrategy }    from '@angular/core'
import { Component }                  from '@angular/core'
import { Directive }                  from '@angular/core'
import { ElementRef }                 from '@angular/core'
import { Injector }                   from '@angular/core'
import { ViewEncapsulation }          from '@angular/core'
import { afterNextRender }            from '@angular/core'
import { booleanAttribute }           from '@angular/core'
import { computed }                   from '@angular/core'
import { effect }                     from '@angular/core'
import { inject }                     from '@angular/core'
import { input }                      from '@angular/core'
import { mergeClasses }               from '@newt-js/ui/core'
import { UiInput }                    from '@newt-js/ui/input'
import { UiInputGroup }               from '@newt-js/ui/input-group'
import { UiInputGroupAddon }          from '@newt-js/ui/input-group'
import { UiInputGroupButton }         from '@newt-js/ui/input-group'
import { NgIcon }                     from '@ng-icons/core'
import { provideIcons }               from '@ng-icons/core'
import { lucideChevronDown }          from '@ng-icons/lucide'
import { lucideX }                    from '@ng-icons/lucide'
import type { ClassValue }            from 'clsx'
// --------------------------------------------------------
import { UiComboboxContent }          from './combobox-content'
import { UiComboboxRoot }             from './combobox.types'
import { comboboxClearVariants }      from './combobox.variants'
import { comboboxInputGroupVariants } from './combobox.variants'
import { comboboxInputHostVariants }  from './combobox.variants'
import { comboboxTriggerVariants }    from './combobox.variants'

@Directive({
  selector: 'button[ui-combobox-trigger]',
  host: {
    type: 'button',
    'aria-haspopup': 'listbox',
    // Bound instead of static so it wins over the `data-slot` of a co-located `ui-input-group-button`.
    '[attr.data-slot]': '"combobox-trigger"',
    '[attr.aria-controls]': 'root.listboxId',
    '[attr.aria-expanded]': 'root.open()',
    '[attr.aria-label]': 'root.ariaLabel() || "Toggle options"',
    '[attr.tabindex]': 'standalone ? "0" : "-1"',
    '[class]': 'classes()',
    '(click)': 'toggle()',
    '(mousedown)': 'onMousedown($event)',
  },
  exportAs: 'uiComboboxTrigger',
})
export class UiComboboxTrigger {
  protected readonly root = inject(UiComboboxRoot)
  private readonly elementRef = inject(ElementRef<HTMLElement>)
  private readonly inputGroup = inject(UiInputGroup, { optional: true })

  readonly class = input<ClassValue>('')

  /** A trigger rendered outside a `ui-input-group` opens the popup on its own and anchors it. */
  protected readonly standalone = this.inputGroup === null

  protected readonly classes = computed(() =>
    mergeClasses(comboboxTriggerVariants({ standalone: this.standalone }), this.class()),
  )

  constructor() {
    if (this.standalone) {
      this.root.registerAnchor(this.elementRef.nativeElement, 'trigger')
    }
  }

  protected toggle(): void {
    if (this.root.isDisabled()) {
      return
    }

    if (this.root.open()) {
      this.root.closePanel()
    } else {
      this.root.openPanel()
    }

    this.root.focusInput()
  }

  /** Keeps the caret inside the combobox input when the trigger is clicked. */
  protected onMousedown(event: MouseEvent): void {
    event.preventDefault()
  }
}

@Directive({
  selector: 'button[ui-combobox-clear]',
  host: {
    type: 'button',
    tabindex: '-1',
    // Bound instead of static so it wins over the `data-slot` of a co-located `ui-input-group-button`.
    // The `group-has-data-[slot=combobox-clear]/input-group:hidden` rule on the trigger depends on it.
    '[attr.data-slot]': '"combobox-clear"',
    '[attr.aria-label]': '"Clear selection"',
    '[class]': 'classes()',
    '(click)': 'clear()',
    '(mousedown)': 'onMousedown($event)',
  },
  exportAs: 'uiComboboxClear',
})
export class UiComboboxClear {
  protected readonly root = inject(UiComboboxRoot)

  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(comboboxClearVariants(), this.class()))

  protected clear(): void {
    if (this.root.isDisabled()) {
      return
    }

    this.root.clear()
    this.root.focusInput()
  }

  protected onMousedown(event: MouseEvent): void {
    event.preventDefault()
  }
}

@Component({
  selector: 'ui-combobox-input',
  imports: [
    NgIcon,
    UiComboboxClear,
    UiComboboxTrigger,
    UiInput,
    UiInputGroupAddon,
    UiInputGroupButton,
    UiInputGroup,
  ],
  template: `
    <ui-input-group [class]="inputGroupClasses()">
      <input
        ui-input
        type="text"
        role="combobox"
        autocomplete="off"
        aria-autocomplete="list"
        [attr.aria-activedescendant]="root.highlightedItem()?.id ?? null"
        [attr.aria-controls]="root.listboxId"
        [attr.aria-describedby]="root.ariaDescribedBy() || null"
        [attr.aria-expanded]="root.open()"
        [attr.aria-invalid]="root.invalid() ? 'true' : null"
        [attr.aria-label]="root.ariaLabel() || null"
        [disabled]="isDisabled()"
        [id]="root.inputId"
        [placeholder]="placeholderText()"
        [readOnly]="!root.searchable()"
        [value]="displayText()"
        (blur)="onBlur()"
        (focus)="onFocus()"
        (input)="onInput($event)"
      />

      <ui-input-group-addon align="inline-end">
        @if (showTrigger()) {
          <button
            type="button"
            ui-input-group-button
            ui-combobox-trigger
            size="icon-xs"
            variant="ghost"
            [disabled]="isDisabled()"
          >
            <ng-icon
              name="lucideChevronDown"
              class="cn-combobox-trigger-icon text-muted-foreground pointer-events-none"
            />
          </button>
        }
        @if (clearVisible()) {
          <button
            type="button"
            ui-input-group-button
            ui-combobox-clear
            size="icon-xs"
            variant="ghost"
            [disabled]="isDisabled()"
          >
            <ng-icon name="lucideX" class="pointer-events-none" />
          </button>
        }
      </ui-input-group-addon>

      <ng-content />
    </ui-input-group>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideChevronDown, lucideX })],
  host: {
    'data-slot': 'combobox-input',
    '[class]': 'classes()',
  },
  exportAs: 'uiComboboxInput',
})
export class UiComboboxInput {
  protected readonly root = inject(UiComboboxRoot)
  private readonly elementRef = inject(ElementRef<HTMLElement>)
  private readonly injector = inject(Injector)

  /** Resolved when the input is projected inside the popup (`ui-combobox-content`), i.e. popup mode. */
  private readonly content = inject(UiComboboxContent, { optional: true })

  readonly class = input<ClassValue>('')
  readonly placeholder = input<string>('')
  readonly showTrigger = input(true, { transform: booleanAttribute })
  readonly showClear = input(false, { transform: booleanAttribute })
  readonly disabled = input(false, { transform: booleanAttribute })

  protected readonly isDisabled = computed(() => this.disabled() || this.root.isDisabled())
  protected readonly clearVisible = computed(() => this.showClear() && this.root.hasValue())

  protected readonly displayText = computed(() =>
    this.root.open() || this.root.multiple() ? this.root.query() : this.root.selectedLabel(),
  )

  protected readonly placeholderText = computed(() => {
    const own = this.placeholder()
    if (own) {
      return own
    }
    return this.root.open() && this.root.searchable() ? this.root.searchPlaceholder() : this.root.placeholder()
  })

  /** The host is `display: contents`, so a consumer's `class` (a width, say) goes on the group. */
  protected readonly classes = computed(() => mergeClasses(comboboxInputHostVariants()))
  protected readonly inputGroupClasses = computed(() => mergeClasses(comboboxInputGroupVariants(), this.class()))

  constructor() {
    effect(() => {
      const open = this.root.open()

      // In popup mode this renders inside the CDK overlay, where a view child never resolves, so the DOM is read
      // from the host once it is rendered.

      afterNextRender(() => this.syncWithRoot(open), { injector: this.injector })
    })
  }

  private syncWithRoot(open: boolean): void {
    const host: HTMLElement = this.elementRef.nativeElement
    const group = host.querySelector<HTMLElement>('[data-slot="input-group"]')
    const element = host.querySelector<HTMLInputElement>('input')

    // A popup that is closed keeps its input out of the document, and a detached input must not be
    // registered as the active one.
    if (!element?.isConnected) {
      return
    }

    // Inside the popup the input group must not become the anchor, otherwise the popup would
    // anchor itself to its own content instead of the standalone trigger.
    if (group && !this.content) {
      this.root.registerAnchor(group, 'input')
    }

    this.root.registerInput(element)

    if (this.content && open) {
      element.focus()
    }
  }

  protected onInput(event: Event): void {
    if (this.isDisabled()) {
      return
    }

    this.root.openPanel()
    this.root.setQuery((event.target as HTMLInputElement).value)
  }

  protected onFocus(): void {
    if (this.isDisabled()) {
      return
    }
    this.root.openPanel()
  }

  protected onBlur(): void {
    this.root.markAsTouched()
  }
}
