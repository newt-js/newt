import { ChangeDetectionStrategy }    from '@angular/core'
import { Component }                  from '@angular/core'
import { InjectionToken }             from '@angular/core'
import { Injector }                   from '@angular/core'
import { ViewEncapsulation }          from '@angular/core'
import { afterNextRender }            from '@angular/core'
import { booleanAttribute }           from '@angular/core'
import { computed }                   from '@angular/core'
import { forwardRef }                 from '@angular/core'
import { inject }                     from '@angular/core'
import { input }                      from '@angular/core'
import { model }                      from '@angular/core'
import type { ClassValue }            from 'clsx'
// --------------------------------------------------------
import { mergeClasses }               from '../../utils/merge-classes'
import { UiDropdownService }          from './dropdown.service'
import type { UiDropdownItemVariant } from './dropdown.variants'
import { dropdownItemVariants }       from './dropdown.variants'
import { dropdownLabelVariants }      from './dropdown.variants'

interface UiDropdownRadioGroup {
  value(): string | undefined
  select(value: string): void
}

const UI_DROPDOWN_RADIO_GROUP = new InjectionToken<UiDropdownRadioGroup>('UI_DROPDOWN_RADIO_GROUP')

const optionalBooleanAttribute = (value: unknown) => (value === undefined ? undefined : booleanAttribute(value))

@Component({
  selector: 'ui-dropdown-menu-group, [ui-dropdown-menu-group]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'group',
    'data-slot': 'dropdown-menu-group',
    '[class]': 'classes()',
  },
  exportAs: 'uiDropdownMenuGroup',
})
export class UiDropdownMenuGroup {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses('block', this.class()))
}

@Component({
  selector: 'ui-dropdown-menu-separator, [ui-dropdown-menu-separator]',
  template: ``,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'separator',
    'aria-orientation': 'horizontal',
    'data-slot': 'dropdown-menu-separator',
    '[class]': 'classes()',
  },
  exportAs: 'uiDropdownMenuSeparator',
})
export class UiDropdownMenuSeparator {
  readonly class = input<ClassValue>('')

  // The styles make it `block`: as an inline element it would lose `h-px` and the margins, and render as a gap.
  protected readonly classes = computed(() => mergeClasses('cn-dropdown-menu-separator', this.class()))
}

@Component({
  selector: 'ui-dropdown-menu-label, [ui-dropdown-menu-label]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'dropdown-menu-label',
    '[class]': 'classes()',
    '[attr.data-inset]': 'inset() || null',
  },
  exportAs: 'uiDropdownMenuLabel',
})
export class UiDropdownMenuLabel {
  readonly class = input<ClassValue>('')
  readonly inset = input(false, { transform: booleanAttribute })

  protected readonly classes = computed(() =>
    mergeClasses(dropdownLabelVariants({ inset: this.inset() }), this.class()),
  )
}

@Component({
  selector: 'ui-dropdown-menu-shortcut, [ui-dropdown-menu-shortcut]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'aria-hidden': 'true',
    'data-slot': 'dropdown-menu-shortcut',
    '[class]': 'classes()',
  },
  exportAs: 'uiDropdownMenuShortcut',
})
export class UiDropdownMenuShortcut {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses('cn-dropdown-menu-shortcut', this.class()))
}

@Component({
  selector: 'ui-dropdown-menu-checkbox-item, [ui-dropdown-menu-checkbox-item]',
  template: `
    <span class="cn-dropdown-menu-item-indicator pointer-events-none">
      @if (checked()) {
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" class="size-4">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      }
    </span>
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[class]': 'classes()',
    role: 'menuitemcheckbox',
    tabindex: '-1',
    'data-slot': 'dropdown-menu-checkbox-item',
    '[attr.aria-checked]': 'checked()',
    '[attr.aria-disabled]': 'disabled()',
    '[attr.data-state]': 'checked() ? "checked" : "unchecked"',
    '[attr.data-disabled]': 'disabled() || null',
    '[attr.data-variant]': 'variant()',
    '(click.prevent-with-stop)': 'onClick()',
  },
  exportAs: 'uiDropdownMenuCheckboxItem',
})
export class UiDropdownMenuCheckboxItem {
  private readonly injector = inject(Injector)
  private readonly dropdownService = inject(UiDropdownService)

  readonly checked = model(false)
  readonly disabled = input(false, { transform: booleanAttribute })

  readonly variant = input<UiDropdownItemVariant>('default')
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() =>
    mergeClasses(dropdownItemVariants({ variant: this.variant(), checkable: 'checkbox' }), this.class()),
  )

  protected onClick() {
    if (this.disabled()) {
      return
    }

    this.checked.set(!this.checked())
    afterNextRender(() => this.dropdownService.closeAndFocusTrigger(), { injector: this.injector })
  }
}

@Component({
  selector: 'ui-dropdown-menu-radio-group, [ui-dropdown-menu-radio-group]',
  template: `
    <ng-content />
  `,
  providers: [
    { provide: UI_DROPDOWN_RADIO_GROUP, useExisting: forwardRef(() => UiDropdownMenuRadioGroup) },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'group',
    'data-slot': 'dropdown-menu-radio-group',
    '[class]': 'classes()',
  },
  exportAs: 'uiDropdownMenuRadioGroup',
})
export class UiDropdownMenuRadioGroup implements UiDropdownRadioGroup {
  readonly value = model<string | undefined>(undefined)
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses('block', this.class()))

  select(value: string) {
    this.value.set(value)
  }
}

@Component({
  selector: 'ui-dropdown-menu-radio-item, [ui-dropdown-menu-radio-item]',
  template: `
    <span class="cn-dropdown-menu-item-indicator pointer-events-none">
      @if (isChecked()) {
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" class="size-4">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      }
    </span>
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[class]': 'classes()',
    role: 'menuitemradio',
    tabindex: '-1',
    'data-slot': 'dropdown-menu-radio-item',
    '[attr.aria-checked]': 'isChecked()',
    '[attr.aria-disabled]': 'disabled()',
    '[attr.data-state]': 'isChecked() ? "checked" : "unchecked"',
    '[attr.data-disabled]': 'disabled() || null',
    '[attr.data-variant]': 'variant()',
    '(click.prevent-with-stop)': 'onClick()',
  },
  exportAs: 'uiDropdownMenuRadioItem',
})
export class UiDropdownMenuRadioItem {
  private readonly injector = inject(Injector)
  private readonly dropdownService = inject(UiDropdownService)
  private readonly radioGroup = inject(UI_DROPDOWN_RADIO_GROUP, { optional: true })

  readonly value = input.required<string>()
  readonly disabled = input(false, { transform: booleanAttribute })

  readonly variant = input<UiDropdownItemVariant>('default')
  readonly class = input<ClassValue>('')

  protected readonly isChecked = computed(() => this.radioGroup?.value() === this.value())
  protected readonly classes = computed(() =>
    mergeClasses(dropdownItemVariants({ variant: this.variant(), checkable: 'radio' }), this.class()),
  )

  protected onClick() {
    if (this.disabled()) {
      return
    }

    this.radioGroup?.select(this.value())
    afterNextRender(() => this.dropdownService.closeAndFocusTrigger(), { injector: this.injector })
  }
}
