import { ChangeDetectionStrategy }  from '@angular/core'
import { Component }                from '@angular/core'
import { ViewEncapsulation }        from '@angular/core'
import { computed }                 from '@angular/core'
import { inject }                   from '@angular/core'
import { input }                    from '@angular/core'
import type { ClassValue }          from 'clsx'
// --------------------------------------------------------
import { mergeClasses }             from '../../utils/merge-classes'
import { ZardCommandComponent }     from './command.component'
import { commandSeparatorVariants } from './command.variants'

@Component({
  selector: 'z-command-divider',
  template: `
    @if (shouldShow()) {
      <div [class]="classes()" role="separator" data-slot="command-separator"></div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  exportAs: 'zCommandDivider',
})
export class ZardCommandDividerComponent {
  private readonly commandComponent = inject(ZardCommandComponent, { optional: true });

  readonly class = input<ClassValue>('');

  protected readonly classes = computed(() => mergeClasses(commandSeparatorVariants(), this.class()));

  protected readonly shouldShow = computed(() => {
    if (!this.commandComponent) {
      return true;
    }

    const searchTerm = this.commandComponent.searchTerm();

    // If no search, always show dividers
    if (searchTerm === '') {
      return true;
    }

    // If there's a search term, hide all dividers for now
    // This is a simple approach - we can make it smarter later
    return false;
  });
}
