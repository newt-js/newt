import { ChangeDetectionStrategy }    from '@angular/core'
import { Component }                  from '@angular/core'
import { Directive }                  from '@angular/core'
import { ElementRef }                 from '@angular/core'
import { ViewEncapsulation }          from '@angular/core'
import { booleanAttribute }           from '@angular/core'
import { computed }                   from '@angular/core'
import { inject }                     from '@angular/core'
import { input }                      from '@angular/core'
import { NgIcon }                     from '@ng-icons/core'
import { provideIcons }               from '@ng-icons/core'
import { lucideX }                    from '@ng-icons/lucide'
import type { ClassValue }            from 'clsx'
// --------------------------------------------------------
import { mergeClasses }               from '../../utils/merge-classes'
import { UiButton }                   from '../button'
import { UiComboboxRoot }             from './combobox.types'
import { comboboxChipRemoveVariants } from './combobox.variants'
import { comboboxChipVariants }       from './combobox.variants'
import { comboboxChipsInputVariants } from './combobox.variants'
import { comboboxChipsVariants }      from './combobox.variants'

@Directive({
  selector: 'button[ui-combobox-chip-remove]',
  host: {
    type: 'button',
    tabindex: '-1',
    // Bound instead of static so it wins over the `data-slot` of a co-located `ui-button`.
    // The `has-data-[slot=combobox-chip-remove]:pe-0` rule on the chip depends on it.
    '[attr.data-slot]': '"combobox-chip-remove"',
    '[attr.aria-label]': '"Remove " + value()',
    '[class]': 'classes()',
    '(click)': 'remove($event)',
  },
  exportAs: 'uiComboboxChipRemove',
})
export class UiComboboxChipRemove {
  private readonly root = inject(UiComboboxRoot)

  readonly class = input<ClassValue>('')
  readonly value = input<string>('')

  protected readonly classes = computed(() => mergeClasses(comboboxChipRemoveVariants(), this.class()))

  protected remove(event: MouseEvent): void {
    event.stopPropagation()

    if (this.root.isDisabled()) {
      return
    }

    this.root.removeValue(this.value())
  }
}

@Component({
  selector: 'ui-combobox-chip, [ui-combobox-chip]',
  imports: [NgIcon, UiButton, UiComboboxChipRemove],
  template: `
    <ng-content />
    @if (showRemove()) {
      <button type="button" ui-button ui-combobox-chip-remove size="icon-xs" variant="ghost" [value]="value()">
        <ng-icon name="lucideX" class="pointer-events-none" aria-hidden="true" />
      </button>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideX })],
  host: {
    'data-slot': 'combobox-chip',
    '[attr.data-value]': 'value()',
    '[class]': 'classes()',
  },
  exportAs: 'uiComboboxChip',
})
export class UiComboboxChip {
  readonly class = input<ClassValue>('')
  readonly value = input.required<string>()
  readonly showRemove = input(true, { transform: booleanAttribute })

  protected readonly classes = computed(() => mergeClasses(comboboxChipVariants(), this.class()))
}

@Component({
  selector: 'input[ui-combobox-chips-input]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    type: 'text',
    role: 'combobox',
    autocomplete: 'off',
    'aria-autocomplete': 'list',
    'data-slot': 'combobox-chip-input',
    '[attr.aria-activedescendant]': 'root.highlightedItem()?.id ?? null',
    '[attr.aria-controls]': 'root.listboxId',
    '[attr.aria-expanded]': 'root.open()',
    '[attr.aria-invalid]': 'root.invalid() ? "true" : null',
    '[attr.aria-label]': 'root.ariaLabel() || null',
    '[class]': 'classes()',
    '[disabled]': 'root.isDisabled()',
    '[value]': 'root.query()',
    '(blur)': 'onBlur()',
    '(focus)': 'onFocus()',
    '(input)': 'onInput($event)',
    '(keydown.backspace)': 'onBackspace()',
  },
  exportAs: 'uiComboboxChipsInput',
})
export class UiComboboxChipsInput {
  protected readonly root = inject(UiComboboxRoot)
  private readonly elementRef = inject(ElementRef<HTMLInputElement>)

  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(comboboxChipsInputVariants(), this.class()))

  constructor() {
    this.root.registerInput(this.elementRef.nativeElement)
  }

  protected onInput(event: Event): void {
    if (this.root.isDisabled()) {
      return
    }

    this.root.openPanel()
    this.root.setQuery((event.target as HTMLInputElement).value)
  }

  protected onFocus(): void {
    if (this.root.isDisabled()) {
      return
    }
    this.root.openPanel()
  }

  protected onBlur(): void {
    this.root.markAsTouched()
  }

  protected onBackspace(): void {
    if (this.root.isDisabled() || this.elementRef.nativeElement.value !== '') {
      return
    }

    this.root.removeLastValue()
  }
}

@Component({
  selector: 'ui-combobox-chips, [ui-combobox-chips]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'combobox-chips',
    '[attr.data-disabled]': 'root.isDisabled() ? "" : null',
    '[class]': 'classes()',
    '(click)': 'focusInput($event)',
  },
  exportAs: 'uiComboboxChips',
})
export class UiComboboxChips {
  protected readonly root = inject(UiComboboxRoot)
  private readonly elementRef = inject(ElementRef<HTMLElement>)

  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(comboboxChipsVariants(), this.class()))

  constructor() {
    this.root.registerAnchor(this.elementRef.nativeElement, 'chips')
  }

  protected focusInput(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('button, input')) {
      return
    }

    this.root.focusInput()
  }
}
