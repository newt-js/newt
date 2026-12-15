import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ElementRef }              from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { booleanAttribute }        from '@angular/core'
import { computed }                from '@angular/core'
import { inject }                  from '@angular/core'
import { input }                   from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import { resizablePanelVariants }  from './resizable.variants'

@Component({
  selector: 'z-resizable-panel',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'resizable-panel',
    '[class]': 'classes()',
    '[attr.data-collapsed]': 'isCollapsed()',
    '[attr.data-panel]': 'true',
  },
  exportAs: 'zResizablePanel',
})
export class ZardResizablePanelComponent {
  readonly elementRef = inject(ElementRef);

  readonly zDefaultSize = input<number | string | undefined>(undefined);
  readonly zMin = input<number | string>(0);
  readonly zMax = input<number | string>(100);
  readonly zCollapsible = input(false, { transform: booleanAttribute });
  readonly zResizable = input(true, { transform: booleanAttribute });
  readonly class = input<ClassValue>('');

  protected readonly isCollapsed = computed(() => {
    const element = this.elementRef.nativeElement as HTMLElement;
    const width = Number.parseFloat(element.style.width || '0');
    const height = Number.parseFloat(element.style.height || '0');
    return width === 0 || height === 0;
  });

  protected readonly classes = computed(() =>
    mergeClasses(resizablePanelVariants({ zCollapsed: this.isCollapsed() }), this.class()),
  );
}
