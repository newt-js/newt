import { ChangeDetectionStrategy }   from '@angular/core'
import { Component }                 from '@angular/core'
import { ElementRef }                from '@angular/core'
import { ViewEncapsulation }         from '@angular/core'
import { forwardRef }                from '@angular/core'
import { inject }                    from '@angular/core'
import { input }                     from '@angular/core'
import { output }                    from '@angular/core'
import { signal }                    from '@angular/core'
import { viewChild }                 from '@angular/core'
import type { ControlValueAccessor } from '@angular/forms'
import { NG_VALUE_ACCESSOR }         from '@angular/forms'
import { NgIcon }                    from '@ng-icons/core'
import { provideIcons }              from '@ng-icons/core'
import { lucideSearch }              from '@ng-icons/lucide'
// --------------------------------------------------------
import { UiInputGroupImports }       from '../input-group/input-group.imports'
import { UiInput }                   from '../input/input'
import { UiCommandRef }              from './command.tokens'

@Component({
  selector: 'ui-command-input',
  imports: [NgIcon, UiInput, ...UiInputGroupImports],
  template: `
    <div data-slot="command-input-wrapper" class="cn-command-input-wrapper">
      <ui-input-group
        class="cn-command-input-group has-[input:focus-visible]:border-input/30! has-[input:focus-visible]:ring-0!"
      >
        <ui-input-group-addon>
          <ng-icon name="lucideSearch" class="cn-command-input-icon shrink-0 opacity-50" />
        </ui-input-group-addon>
        <input
          ui-input
          #searchInput
          [placeholder]="placeholder()"
          [value]="searchTerm()"
          [disabled]="disabled()"
          (input)="onInput($event)"
          (keydown)="onKeyDown($event)"
          (blur)="onTouched()"
          aria-controls="command-list"
          aria-describedby="command-instructions"
          aria-haspopup="listbox"
          aria-label="Search commands"
          autocomplete="off"
          autocorrect="off"
          spellcheck="false"
          role="combobox"
          [attr.aria-expanded]="true"
        />
      </ui-input-group>
    </div>
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UiCommandInput),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideSearch })],
  exportAs: 'uiCommandInput',
})
export class UiCommandInput implements ControlValueAccessor {
  private readonly commandComponent = inject(UiCommandRef, { optional: true })
  // `#searchInput` sits on an `input[ui-input]` component, so read the element explicitly.
  readonly searchInput = viewChild<unknown, ElementRef<HTMLInputElement>>('searchInput', { read: ElementRef })

  readonly placeholder = input<string>('Type a command or search...')

  readonly valueChange = output<string>()

  readonly searchTerm = signal('')
  readonly disabled = signal(false)

  protected onChange = (_: string) => {
    // Replaced by the forms API.
  }

  protected onTouched = () => {
    // Replaced by the forms API.
  }

  onInput(event: Event) {
    const { value } = event.target as HTMLInputElement
    this.updateParentComponents(value)
  }

  updateParentComponents(value: string): void {
    this.searchTerm.set(value)
    this.commandComponent?.onSearch(value)
    this.onChange(value)
    this.valueChange.emit(value)
  }

  onKeyDown(event: KeyboardEvent) {
    if (['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(event.key)) {
      if (event.key !== 'Escape') {
        event.preventDefault()
        event.stopPropagation()
      }
      this.commandComponent?.onKeyDown(event)
    }
  }

  writeValue(value: string | null): void {
    const normalized = value ?? ''
    this.searchTerm.set(normalized)
    this.commandComponent?.onSearch(normalized)
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled)
  }

  focus(): void {
    this.searchInput()?.nativeElement?.focus()
  }
}
