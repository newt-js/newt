import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { input }                   from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import { commandListVariants }     from './command.variants'

@Component({
  selector: 'ui-command-list',
  template: `
    <div [class]="classes()" role="listbox" id="command-list" data-slot="command-list">
      <ng-content />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  exportAs: 'uiCommandList',
})
export class UiCommandList {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(commandListVariants(), this.class()))
}
