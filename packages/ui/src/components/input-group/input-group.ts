import { ChangeDetectionStrategy }        from '@angular/core'
import { Component }                      from '@angular/core'
import { Directive }                      from '@angular/core'
import { ElementRef }                     from '@angular/core'
import { ViewEncapsulation }              from '@angular/core'
import { computed }                       from '@angular/core'
import { inject }                         from '@angular/core'
import { input }                          from '@angular/core'
import type { ClassValue }                from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                   from '../../utils/merge-classes'
import type { UiInputGroupAddonAlign }    from './input-group.variants'
import type { UiInputGroupButtonSize }    from './input-group.variants'
import type { UiInputGroupButtonVariant } from './input-group.variants'
import { inputGroupAddonVariants }        from './input-group.variants'
import { inputGroupButtonVariants }       from './input-group.variants'
import { inputGroupTextVariants }         from './input-group.variants'
import { inputGroupVariants }             from './input-group.variants'

@Component({
  selector: 'ui-input-group, [ui-input-group]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'group',
    'data-slot': 'input-group',
    '[class]': 'classes()',
  },
  exportAs: 'uiInputGroup',
})
export class UiInputGroup {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(inputGroupVariants(), this.class()))
}

@Component({
  selector: 'ui-input-group-addon, [ui-input-group-addon]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'group',
    'data-slot': 'input-group-addon',
    '[attr.data-align]': 'align()',
    '[class]': 'classes()',
    '(click)': 'onClick($event)',
  },
  exportAs: 'uiInputGroupAddon',
})
export class UiInputGroupAddon {
  private readonly elementRef = inject(ElementRef<HTMLElement>)

  readonly class = input<ClassValue>('')
  readonly align = input<UiInputGroupAddonAlign>('inline-start')

  protected readonly classes = computed(() =>
    mergeClasses(inputGroupAddonVariants({ align: this.align() }), this.class()),
  )

  protected onClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('button')) {
      return
    }

    const control = this.elementRef.nativeElement.parentElement?.querySelector('input, textarea') as HTMLElement | null
    control?.focus()
  }
}

@Directive({
  selector: 'button[ui-input-group-button]',
  host: {
    type: 'button',
    'data-slot': 'input-group-button',
    '[attr.data-size]': 'size()',
    '[class]': 'classes()',
  },
  exportAs: 'uiInputGroupButton',
})
export class UiInputGroupButton {
  readonly class = input<ClassValue>('')
  readonly variant = input<UiInputGroupButtonVariant>('ghost')
  readonly size = input<UiInputGroupButtonSize>('xs')

  protected readonly classes = computed(() =>
    mergeClasses(inputGroupButtonVariants({ variant: this.variant(), size: this.size() }), this.class()),
  )
}

@Component({
  selector: 'ui-input-group-text, span[ui-input-group-text]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'input-group-text',
    '[class]': 'classes()',
  },
  exportAs: 'uiInputGroupText',
})
export class UiInputGroupText {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(inputGroupTextVariants(), this.class()))
}
