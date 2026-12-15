import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { contentChildren }         from '@angular/core'
import { inject }                  from '@angular/core'
import { input }                   from '@angular/core'
import { signal }                  from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import { UiCommand }               from './command'
import { UiCommandOption }         from './command-option'
import { commandGroupVariants }    from './command.variants'

export abstract class UiCommandOptionGroupRef {
  abstract registerOption(option: UiCommandOption): void
  abstract unregisterOption(option: UiCommandOption): void
}

@Component({
  selector: 'ui-command-option-group',
  template: `
    @if (isGroupVisible()) {
      <div [class]="classes()" role="group" data-slot="command-group">
        @if (label()) {
          <div data-slot="command-group-heading" role="presentation">
            {{ label() }}
          </div>
        }
        <div role="group">
          <ng-content />
        </div>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  exportAs: 'uiCommandOptionGroup',
})
export class UiCommandOptionGroup implements UiCommandOptionGroupRef {
  private readonly commandComponent = inject(UiCommand, { optional: true })
  private readonly optionComponentsAsChildren = contentChildren(UiCommandOption, { descendants: true })
  private readonly registeredOptionComponents = signal<UiCommandOption[]>([])

  readonly label = input.required<string>()
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(commandGroupVariants(), this.class()))
  private readonly optionComponents = computed(() =>
    this.optionComponentsAsChildren().length ? this.optionComponentsAsChildren() : this.registeredOptionComponents(),
  )

  protected readonly isGroupVisible = computed(() => {
    if (!this.commandComponent || !this.optionComponents().length) {
      return true
    }

    const searchTerm = this.commandComponent.searchTerm()
    if (!searchTerm) {
      return true
    }

    const filteredOptions = this.commandComponent.filteredOptions()
    return this.optionComponents().some(option => filteredOptions.includes(option))
  })

  registerOption(option: UiCommandOption) {
    this.registeredOptionComponents.update(current => [...current, option])
  }

  unregisterOption(option: UiCommandOption) {
    this.registeredOptionComponents.update(current => current.filter(o => o !== option))
  }
}
