import { ChangeDetectionStrategy }   from '@angular/core'
import { Component }                 from '@angular/core'
import { ViewEncapsulation }         from '@angular/core'
import { computed }                  from '@angular/core'
import { contentChild }              from '@angular/core'
import { contentChildren }           from '@angular/core'
import { effect }                    from '@angular/core'
import { forwardRef }                from '@angular/core'
import { input }                     from '@angular/core'
import { output }                    from '@angular/core'
import { signal }                    from '@angular/core'
import type { ControlValueAccessor } from '@angular/forms'
import { FormsModule }               from '@angular/forms'
import { NG_VALUE_ACCESSOR }         from '@angular/forms'
import type { IconName }             from '@ng-icons/core'
import type { ClassValue }           from 'clsx'
// --------------------------------------------------------
import { mergeClasses }              from '../../utils/merge-classes'
import { UiCommandInput }            from './command-input'
import { UiCommandOption }           from './command-option'
import { UiCommandRef }              from './command.tokens'
import { commandVariants }           from './command.variants'

export interface UiCommandOptionConfig {
  value: unknown
  label: string
  disabled?: boolean
  command?: string
  shortcut?: string
  icon?: IconName
  action?: () => void
  key?: string
}

export interface UiCommandGroupConfig {
  label: string
  options: UiCommandOptionConfig[]
}

export interface UiCommandConfig {
  placeholder?: string
  emptyText?: string
  groups: UiCommandGroupConfig[]
  dividers?: boolean
  onSelect?: (option: UiCommandOptionConfig) => void
}

@Component({
  selector: 'ui-command',
  imports: [FormsModule],
  template: `
    <div [class]="classes()">
      <div id="command-instructions" class="sr-only">
        Use arrow keys to navigate, Enter to select, Escape to clear selection.
      </div>
      <div id="command-status" class="sr-only" aria-live="polite" aria-atomic="true">
        {{ statusMessage() }}
      </div>
      <ng-content />
    </div>
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UiCommand),
      multi: true,
    },
    {
      provide: UiCommandRef,
      useExisting: forwardRef(() => UiCommand),
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'command',
    role: 'combobox',
    'aria-controls': 'command-list',
    'aria-haspopup': 'listbox',
    '[attr.aria-expanded]': 'true',
    '(keydown.{arrowdown,arrowup,enter,escape}.prevent)': 'onKeyDown($event)',
  },
  exportAs: 'uiCommand',
})
export class UiCommand implements ControlValueAccessor, UiCommandRef {
  private readonly commandInput = contentChild(UiCommandInput)
  private readonly optionComponentsAsChildren = contentChildren(UiCommandOption, { descendants: true })
  private readonly registeredOptionComponents = signal<UiCommandOption[]>([])

  readonly class = input<ClassValue>('')

  readonly commandChange = output<UiCommandOptionConfig>()
  readonly commandSelected = output<UiCommandOptionConfig>()

  readonly searchTerm = signal('')
  readonly selectedIndex = signal(0)

  // `selectedIndex` clamped to `filteredOptions` and moved off disabled options; -1 when none is enabled.
  private readonly resolvedIndex = computed(() => {
    const options = this.filteredOptions()
    const len = options.length
    if (len === 0) {
      return -1
    }

    const raw = this.selectedIndex()
    const target = raw < 0 || raw >= len ? 0 : raw

    if (!options[target].disabled()) {
      return target
    }

    for (let i = 1; i < len; i++) {
      const candidate = (target + i) % len
      if (!options[candidate].disabled()) {
        return candidate
      }
    }
    return -1
  })

  // The next enabled option in the direction, wrapping around; -1 when there is none.
  private findEnabledIndex(from: number, direction: 1 | -1, options: readonly UiCommandOption[]): number {
    const len = options.length
    if (len === 0) {
      return -1
    }
    let idx = from
    for (let i = 0; i < len; i++) {
      idx = (idx + direction + len) % len
      if (!options[idx].disabled()) {
        return idx
      }
    }
    return -1
  }

  protected readonly optionComponents = computed(() =>
    this.optionComponentsAsChildren().length ? this.optionComponentsAsChildren() : this.registeredOptionComponents(),
  )

  registerOption(option: UiCommandOption) {
    this.registeredOptionComponents.update(current => [...current, option])
  }

  unregisterOption(option: UiCommandOption) {
    this.registeredOptionComponents.update(current => current.filter(o => o !== option))
  }

  private readonly optionsUpdateTrigger = signal(0)

  protected readonly classes = computed(() => mergeClasses(commandVariants(), this.class()))

  readonly filteredOptions = computed(() => {
    const searchTerm = this.searchTerm()
    // Read so `refreshOptions` can force a recompute.
    this.optionsUpdateTrigger()

    if (!this.optionComponents()) {
      return []
    }

    const lowerSearchTerm = searchTerm.toLowerCase().trim()
    if (!lowerSearchTerm) {
      return this.optionComponents()
    }

    return this.optionComponents().filter(option => {
      const label = option.label().toLowerCase()
      const command = option.command()?.toLowerCase() ?? ''
      return label.includes(lowerSearchTerm) || command.includes(lowerSearchTerm)
    })
  })

  /** True when a search matches nothing, to show an empty state next to the list. */
  readonly isEmpty = computed(() => {
    const searchTerm = this.searchTerm().trim()
    if (!searchTerm) {
      return false
    }
    return this.filteredOptions().length === 0
  })

  protected readonly statusMessage = computed(() => {
    const searchTerm = this.searchTerm().trim()
    const filteredCount = this.filteredOptions().length

    if (!searchTerm) {
      return searchTerm
    }

    if (!filteredCount) {
      return `No results found for "${searchTerm}"`
    }

    return `${filteredCount} result${filteredCount === 1 ? '' : 's'} found for "${searchTerm}"`
  })

  private onChange = (_value: unknown) => {
    // Replaced in registerOnChange.
  }

  private onTouched = () => {
    // Replaced in registerOnTouched.
  }

  constructor() {
    this.triggerOptionsUpdate()

    effect(() => {
      const idx = this.resolvedIndex()
      this.filteredOptions().forEach((opt, i) => opt.setSelected(i === idx))
    })
  }

  private triggerOptionsUpdate(): void {
    this.optionsUpdateTrigger.update(value => value + 1)
  }

  onSearch(searchTerm: string) {
    this.searchTerm.set(searchTerm)
    this.selectedIndex.set(0)
  }

  /** Sets the active option, by index into `filteredOptions`. Options call it on `mouseenter`. */
  setActiveByIndex(index: number) {
    this.selectedIndex.set(index)
  }

  selectOption(option: UiCommandOption) {
    const commandOption: UiCommandOptionConfig = {
      value: option.value(),
      label: option.label(),
      disabled: option.disabled(),
      command: option.command(),
      shortcut: option.shortcut(),
      icon: option.icon(),
    }

    this.onChange(commandOption.value)
    this.commandChange.emit(commandOption)
    this.commandSelected.emit(commandOption)
  }

  onKeyDown(event: Event) {
    const filteredOptions = this.filteredOptions()
    if (filteredOptions.length === 0) {
      return
    }

    const { key } = event as KeyboardEvent
    const currentIndex = this.resolvedIndex()

    switch (key) {
      case 'ArrowDown': {
        const nextIndex = this.findEnabledIndex(currentIndex, 1, filteredOptions)
        if (nextIndex >= 0) {
          this.selectedIndex.set(nextIndex)
          filteredOptions[nextIndex].scrollIntoView()
        }
        break
      }
      case 'ArrowUp': {
        const prevIndex = this.findEnabledIndex(currentIndex, -1, filteredOptions)
        if (prevIndex >= 0) {
          this.selectedIndex.set(prevIndex)
          filteredOptions[prevIndex].scrollIntoView()
        }
        break
      }
      case 'Enter':
        if (currentIndex >= 0 && currentIndex < filteredOptions.length) {
          const selectedOption = filteredOptions[currentIndex]
          if (!selectedOption.disabled()) {
            this.selectOption(selectedOption)
          }
        }
        break
      case 'Escape':
        this.selectedIndex.set(0)
        break
    }
  }

  writeValue(_value: unknown): void {
    // The command holds no value: it only emits what is chosen.
  }

  registerOnChange(fn: (value: unknown) => void): void {
    this.onChange = fn
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn
  }

  setDisabledState(_isDisabled: boolean): void {
    // A command has no disabled state.
  }

  /** Recomputes `filteredOptions`. */

  refreshOptions(): void {
    this.triggerOptionsUpdate()
  }

  focus
(): void {
    this.commandInput()?.focus()
  }
}
