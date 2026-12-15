import { ChangeDetectionStrategy }     from '@angular/core'
import { Component }                   from '@angular/core'
import { ViewEncapsulation }           from '@angular/core'
import { computed }                    from '@angular/core'
import { contentChild }                from '@angular/core'
import { input }                       from '@angular/core'
import type { ClassValue }             from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                from '../../utils/merge-classes'
import type { UiBubbleAlign }          from './bubble.variants'
import type { UiBubbleReactionsAlign } from './bubble.variants'
import type { UiBubbleReactionsSide }  from './bubble.variants'
import type { UiBubbleVariant }        from './bubble.variants'
import { bubbleContentVariants }       from './bubble.variants'
import { bubbleGroupVariants }         from './bubble.variants'
import { bubbleReactionsVariants }     from './bubble.variants'
import { bubbleVariants }              from './bubble.variants'

@Component({
  selector: 'ui-bubble-group, [ui-bubble-group]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'bubble-group',
    '[class]': 'classes()',
  },
  exportAs: 'uiBubbleGroup',
})
export class UiBubbleGroup {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(bubbleGroupVariants(), this.class()))
}

@Component({
  selector: 'ui-bubble-content, [ui-bubble-content]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'bubble-content',
    '[class]': 'classes()',
  },
  exportAs: 'uiBubbleContent',
})
export class UiBubbleContent {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(bubbleContentVariants(), this.class()))
}

@Component({
  selector: 'ui-bubble, [ui-bubble]',
  template: `
    <ng-content select="ui-bubble-content, [ui-bubble-content]" />
    <ng-content select="ui-bubble-reactions, [ui-bubble-reactions]" />
    @if (!hasContent()) {
      <div data-slot="bubble-content" [class]="contentClasses()">
        <ng-content />
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'bubble',
    '[attr.data-variant]': 'variant()',
    '[attr.data-align]': 'align()',
    '[class]': 'classes()',
  },
  exportAs: 'uiBubble',
})
export class UiBubble {
  readonly class = input<ClassValue>('')
  readonly variant = input<UiBubbleVariant>('default')
  readonly align = input<UiBubbleAlign>('start')

  // Without a `ui-bubble-content` child the bubble renders the content surface itself. Project one for a `class`
  // override or to render the whole turn as a button or anchor.
  private readonly projectedContent = contentChild(UiBubbleContent, { descendants: false })

  protected readonly hasContent = computed(() => !!this.projectedContent())
  protected readonly contentClasses = computed(() => bubbleContentVariants())
  protected readonly classes = computed(() =>
    mergeClasses(bubbleVariants({ variant: this.variant() }), this.class()),
  )
}

@Component({
  selector: 'ui-bubble-reactions, [ui-bubble-reactions]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'bubble-reactions',
    '[attr.data-side]': 'side()',
    '[attr.data-align]': 'align()',
    '[class]': 'classes()',
  },
  exportAs: 'uiBubbleReactions',
})
export class UiBubbleReactions {
  readonly class = input<ClassValue>('')
  readonly side = input<UiBubbleReactionsSide>('bottom')
  readonly align = input<UiBubbleReactionsAlign>('end')

  protected readonly classes = computed(() =>
    mergeClasses(bubbleReactionsVariants({ side: this.side(), align: this.align() }), this.class()),
  )
}
