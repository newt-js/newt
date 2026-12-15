import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { computed }                from '@angular/core'
import { input }                   from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { mergeClasses }            from '../../utils/merge-classes'
import type { UiItemMediaVariant } from './item.variants'
import type { UiItemSize }         from './item.variants'
import type { UiItemVariant }      from './item.variants'
import { itemActionsVariants }     from './item.variants'
import { itemContentVariants }     from './item.variants'
import { itemDescriptionVariants } from './item.variants'
import { itemFooterVariants }      from './item.variants'
import { itemGroupVariants }       from './item.variants'
import { itemHeaderVariants }      from './item.variants'
import { itemMediaVariants }       from './item.variants'
import { itemSeparatorVariants }   from './item.variants'
import { itemTitleVariants }       from './item.variants'
import { itemVariants }            from './item.variants'

@Component({
  selector: 'ui-item-group, [ui-item-group]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'list',
    'data-slot': 'item-group',
    '[class]': 'classes()',
  },
  exportAs: 'uiItemGroup',
})
export class UiItemGroup {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(itemGroupVariants(), this.class()))
}

@Component({
  selector: 'ui-item-separator, [ui-item-separator]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'separator',
    'aria-orientation': 'horizontal',
    'data-slot': 'item-separator',
    '[class]': 'classes()',
  },
  exportAs: 'uiItemSeparator',
})
export class UiItemSeparator {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(itemSeparatorVariants(), this.class()))
}

@Component({
  selector: 'ui-item, [ui-item]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'item',
    '[attr.data-variant]': 'variant()',
    '[attr.data-size]': 'size()',
    '[class]': 'classes()',
  },
  exportAs: 'uiItem',
})
export class UiItem {
  readonly class = input<ClassValue>('')
  readonly variant = input<UiItemVariant>('default')
  readonly size = input<UiItemSize>('default')

  protected readonly classes = computed(() =>
    mergeClasses(itemVariants({ variant: this.variant(), size: this.size() }), this.class()),
  )
}

@Component({
  selector: 'ui-item-media, [ui-item-media]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'item-media',
    '[attr.data-variant]': 'variant()',
    '[class]': 'classes()',
  },
  exportAs: 'uiItemMedia',
})
export class UiItemMedia {
  readonly class = input<ClassValue>('')
  readonly variant = input<UiItemMediaVariant>('default')

  protected readonly classes = computed(() =>
    mergeClasses(itemMediaVariants({ variant: this.variant() }), this.class()),
  )
}

@Component({
  selector: 'ui-item-content, [ui-item-content]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'item-content',
    '[class]': 'classes()',
  },
  exportAs: 'uiItemContent',
})
export class UiItemContent {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(itemContentVariants(), this.class()))
}

@Component({
  selector: 'ui-item-title, [ui-item-title]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'item-title',
    '[class]': 'classes()',
  },
  exportAs: 'uiItemTitle',
})
export class UiItemTitle {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(itemTitleVariants(), this.class()))
}

@Component({
  selector: 'ui-item-description, p[ui-item-description]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'item-description',
    '[class]': 'classes()',
  },
  exportAs: 'uiItemDescription',
})
export class UiItemDescription {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(itemDescriptionVariants(), this.class()))
}

@Component({
  selector: 'ui-item-actions, [ui-item-actions]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'item-actions',
    '[class]': 'classes()',
  },
  exportAs: 'uiItemActions',
})
export class UiItemActions {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(itemActionsVariants(), this.class()))
}

@Component({
  selector: 'ui-item-header, [ui-item-header]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'item-header',
    '[class]': 'classes()',
  },
  exportAs: 'uiItemHeader',
})
export class UiItemHeader {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(itemHeaderVariants(), this.class()))
}

@Component({
  selector: 'ui-item-footer, [ui-item-footer]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'item-footer',
    '[class]': 'classes()',
  },
  exportAs: 'uiItemFooter',
})
export class UiItemFooter {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(itemFooterVariants(), this.class()))
}
