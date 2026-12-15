import { Directive }               from '@angular/core'
import { computed }                from '@angular/core'
import { input }                   from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import type { UiNativeSelectSize } from './native-select.variants'
import { nativeSelectVariants }    from './native-select.variants'

@Directive({
  selector: 'select[ui-native-select]',
  host: {
    'data-slot': 'native-select',
    '[attr.data-size]': 'size()',
    '[class]': 'classes()',
  },
  exportAs: 'uiNativeSelect',
})
export class UiNativeSelect {
  readonly size = input<UiNativeSelectSize>('default')
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() =>
    mergeClasses(nativeSelectVariants({ size: this.size() }), this.class()),
  )
}
