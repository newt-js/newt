import { Directive }                         from '@angular/core'
import { computed }                          from '@angular/core'
import { input }                             from '@angular/core'
import type { ClassValue }                   from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                      from '../../utils/merge-classes'
import type { ZardNativeSelectSizeVariants } from './native-select.variants'
import { nativeSelectVariants }              from './native-select.variants'

@Directive({
  selector: 'select[z-native-select]',
  host: {
    'data-slot': 'native-select',
    '[attr.data-size]': 'zSize()',
    '[class]': 'classes()',
  },
  exportAs: 'zNativeSelect',
})
export class ZardNativeSelectDirective {
  readonly zSize = input<ZardNativeSelectSizeVariants>('default');
  readonly class = input<ClassValue>('');

  protected readonly classes = computed(() =>
    mergeClasses(nativeSelectVariants({ zSize: this.zSize() }), this.class()),
  );
}
