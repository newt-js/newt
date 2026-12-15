import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { TemplateRef }        from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { booleanAttribute }        from '@angular/core'
import { computed }                from '@angular/core'
import { input }                   from '@angular/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { UiStringTemplateOutlet }  from '../../core'
import { mergeClasses }            from '../../utils/merge-classes'
import type { UiCardSizeType }     from './card.variants'
import { cardActionVariants }      from './card.variants'
import { cardContentVariants }     from './card.variants'
import { cardDescriptionVariants } from './card.variants'
import { cardFooterVariants }      from './card.variants'
import { cardHeaderVariants }      from './card.variants'
import { cardTitleVariants }       from './card.variants'
import { cardVariants }            from './card.variants'

@Component({
  selector: 'ui-card-title, [ui-card-title]',
  imports: [UiStringTemplateOutlet],
  template: `
    <ng-container *uiStringTemplateOutlet="title()">{{ title() }}</ng-container>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    // The title input is content, not the host's tooltip.
    '[attr.title]': 'null',
    'data-slot': 'card-title',
    '[class]': 'classes()',
  },
  exportAs: 'uiCardTitle',
})
export class UiCardTitle {
  readonly class = input<ClassValue>('')
  readonly title = input<string | TemplateRef<void>>()

  protected readonly classes = computed(() => mergeClasses(cardTitleVariants(), this.class()))
}

@Component({
  selector: 'ui-card-description, [ui-card-description]',
  imports: [UiStringTemplateOutlet],
  template: `
    <ng-container *uiStringTemplateOutlet="description()">{{ description() }}</ng-container>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'card-description',
    '[class]': 'classes()',
  },
  exportAs: 'uiCardDescription',
})
export class UiCardDescription {
  readonly class = input<ClassValue>('')
  readonly description = input<string | TemplateRef<void>>()

  protected readonly classes = computed(() => mergeClasses(cardDescriptionVariants(), this.class()))
}

@Component({
  selector: 'ui-card-action, [ui-card-action]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'card-action',
    '[class]': 'classes()',
  },
  exportAs: 'uiCardAction',
})
export class UiCardAction {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(cardActionVariants(), this.class()))
}

@Component({
  selector: 'ui-card-header, [ui-card-header]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'card-header',
    '[class]': 'classes()',
  },
  exportAs: 'uiCardHeader',
})
export class UiCardHeader {
  readonly class = input<ClassValue>('')
  readonly headerBorder = input(false, { transform: booleanAttribute })

  protected readonly classes = computed(() =>
    mergeClasses(cardHeaderVariants(), this.headerBorder() ? 'border-b' : '', this.class()),
  )
}

@Component({
  selector: 'ui-card-content, [ui-card-content]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'card-content',
    '[class]': 'classes()',
  },
  exportAs: 'uiCardContent',
})
export class UiCardContent {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(cardContentVariants(), this.class()))
}

@Component({
  selector: 'ui-card-footer, [ui-card-footer]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'card-footer',
    '[class]': 'classes()',
  },
  exportAs: 'uiCardFooter',
})
export class UiCardFooter {
  readonly class = input<ClassValue>('')
  readonly footerBorder = input(false, { transform: booleanAttribute })

  protected readonly classes = computed(() =>
    mergeClasses(cardFooterVariants(), this.footerBorder() ? 'border-t' : '', this.class()),
  )
}

@Component({
  selector: 'ui-card, [ui-card]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'card',
    '[attr.data-size]': 'size()',
    '[class]': 'classes()',
  },
  exportAs: 'uiCard',
})
export class UiCard {
  readonly class = input<ClassValue>('')
  readonly size = input<UiCardSizeType>('default')

  protected readonly classes = computed(() => mergeClasses(cardVariants(), this.class()))
}
