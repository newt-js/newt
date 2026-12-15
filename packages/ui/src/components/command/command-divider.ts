import { ChangeDetectionStrategy }  from '@angular/core'
import { Component }                from '@angular/core'
import { ViewEncapsulation }        from '@angular/core'
import { computed }                 from '@angular/core'
import { inject }                   from '@angular/core'
import { input }                    from '@angular/core'
import type { ClassValue }          from 'clsx'
// --------------------------------------------------------
import { mergeClasses }             from '../../utils/merge-classes'
import { UiCommand }                from './command'
import { commandSeparatorVariants } from './command.variants'

@Component({
  selector: 'ui-command-divider',
  template: `
    @if (shouldShow()) {
      <div [class]="classes()" role="separator" data-slot="command-separator"></div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  exportAs: 'uiCommandDivider',
})
export class UiCommandDivider {
  private readonly commandComponent = inject(UiCommand, { optional: true })

  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(commandSeparatorVariants(), this.class()))

  protected readonly shouldShow = computed(() => {
    if (!this.commandComponent) {
      return true
    }

    const searchTerm = this.commandComponent.searchTerm()

    if (searchTerm === '') {
      return true
    }

    return false
  })
}
