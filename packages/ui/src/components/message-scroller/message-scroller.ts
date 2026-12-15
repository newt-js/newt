import { ChangeDetectionStrategy }         from '@angular/core'
import { Component }                       from '@angular/core'
import { ElementRef }                      from '@angular/core'
import { HostAttributeToken }              from '@angular/core'
import { ViewEncapsulation }               from '@angular/core'
import { afterNextRender }                 from '@angular/core'
import { booleanAttribute }                from '@angular/core'
import { computed }                        from '@angular/core'
import { inject }                          from '@angular/core'
import { input }                           from '@angular/core'
import { numberAttribute }                 from '@angular/core'
import { viewChild }                       from '@angular/core'
import { NgIcon }                          from '@ng-icons/core'
import { provideIcons }                    from '@ng-icons/core'
import { lucideArrowDown }                 from '@ng-icons/lucide'
import type { ClassValue }                 from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                    from '../../utils/merge-classes'
import type { UiMessageScrollerConfig }    from './message-scroller.service'
import type { UiMessageScrollerPosition }  from './message-scroller.service'
import { UiMessageScrollerService }        from './message-scroller.service'
import type { UiMessageScrollerDirection } from './message-scroller.variants'
import { messageScrollerButtonVariants }   from './message-scroller.variants'
import { messageScrollerContentVariants }  from './message-scroller.variants'
import { messageScrollerItemVariants }     from './message-scroller.variants'
import { messageScrollerVariants }         from './message-scroller.variants'
import { messageScrollerViewportVariants } from './message-scroller.variants'

/**
 * Scroll container for a chat transcript. Project `ui-message-scroller-item` rows (and optionally a
 * `[ui-message-scroller-button]`); the scroller follows the live edge, keeps the reader's place and
 * exposes its state through `UiMessageScrollerService`.
 *
 * The viewport is a labelled `region` named "Messages". Set `aria-label` on the host to rename it.
 */
@Component({
  selector: 'ui-message-scroller, [ui-message-scroller]',
  template: `
    <div
      #viewport
      data-slot="message-scroller-viewport"
      role="region"
      tabindex="0"
      [attr.aria-label]="label"
      [attr.data-scrollable]="scrollableAttr()"
      [attr.data-autoscrolling]="autoscrollingAttr()"
      [attr.data-pending-scroll]="pendingAttr()"
      [class]="viewportClasses()"
    >
      <div
        #content
        data-slot="message-scroller-content"
        role="log"
        aria-relevant="additions"
        [attr.aria-busy]="busy() || null"
        [class]="contentClasses()"
      >
        <ng-content />
      </div>
      <div #spacer data-slot="message-scroller-spacer" aria-hidden="true"></div>
    </div>
    <ng-content select="[ui-message-scroller-button]" />
  `,
  providers: [UiMessageScrollerService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'message-scroller',
    '[attr.data-scrollable]': 'scrollableAttr()',
    '[attr.data-autoscrolling]': 'autoscrollingAttr()',
    '[attr.data-pending-scroll]': 'pendingAttr()',
    '[class]': 'classes()',
  },
  exportAs: 'uiMessageScroller',
})
export class UiMessageScroller {
  /** Follow new content while the reader is at the live edge; any manual scroll releases it. */
  readonly autoScroll = input(false, { transform: booleanAttribute })
  /** Opening position on the first non-empty render. */
  readonly defaultPosition = input<UiMessageScrollerPosition>('end')
  /** Keep the visible row stable when older messages are prepended. */
  readonly preserveScrollOnPrepend = input(true, { transform: booleanAttribute })
  /** Distance in px from an edge that still counts as being at the edge. */
  readonly edgeThreshold = input(8, { transform: numberAttribute })
  /** Margin applied to the aligned edge when scrolling to a message. */
  readonly scrollMargin = input(0, { transform: numberAttribute })
  /** How much of the previous row, in px, stays visible above a newly anchored turn. */
  readonly previousItemPeek = input(64, { transform: numberAttribute })
  /** Sets `aria-busy` on the transcript while a turn streams, so announcements wait for the finished row. */
  readonly busy = input(false, { transform: booleanAttribute })
  /** Classes for the transcript content (the `role="log"` element), such as its padding or gap. */
  readonly contentClass = input<ClassValue>('')
  readonly class = input<ClassValue>('')

  /** The state and commands of this scroller: the instance `inject(UiMessageScrollerService)` returns inside it. */
  readonly service = inject(UiMessageScrollerService)

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef)
  protected readonly label = inject(new HostAttributeToken('aria-label'), { optional: true }) ?? 'Messages'

  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport')
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content')
  private readonly spacer = viewChild.required<ElementRef<HTMLElement>>('spacer')

  private readonly config = computed<UiMessageScrollerConfig>(() => ({
    autoScroll: this.autoScroll(),
    defaultPosition: this.defaultPosition(),
    preserveScrollOnPrepend: this.preserveScrollOnPrepend(),
    edgeThreshold: this.edgeThreshold(),
    scrollMargin: this.scrollMargin(),
    previousItemPeek: this.previousItemPeek(),
  }))

  protected readonly classes = computed(() => mergeClasses(messageScrollerVariants(), this.class()))
  protected readonly viewportClasses = computed(() => messageScrollerViewportVariants())
  protected readonly contentClasses = computed(() =>
    mergeClasses(messageScrollerContentVariants(), this.contentClass()),
  )

  /** `start`, `end`, `start end`, or absent when the transcript fits. */
  protected readonly scrollableAttr = computed(() => {
    const { start, end } = this.service.scrollable()
    return [start && 'start', end && 'end'].filter(Boolean).join(' ') || null
  })

  protected readonly autoscrollingAttr = computed(() => (this.service.autoscrolling() ? '' : null))
  protected readonly pendingAttr = computed(() =>
    this.service.pendingScroll() && this.defaultPosition() !== 'start' ? '' : null,
  )

  constructor() {
    // The label lives on the viewport; a leftover `aria-label` on the role-less host would be an axe violation.
    this.host.nativeElement.removeAttribute('aria-label')

    afterNextRender(() => {
      this.service.attach(
        {
          viewport: this.viewport().nativeElement,
          content: this.content().nativeElement,
          spacer: this.spacer().nativeElement,
        },
        () => this.config(),
      )
    })
  }
}

/** One transcript row: a message, marker, typing row, or a "load earlier" row. Direct child of `ui-message-scroller`. */
@Component({
  selector: 'ui-message-scroller-item, [ui-message-scroller-item]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'message-scroller-item',
    '[attr.data-message-id]': 'messageId() || null',
    '[attr.data-scroll-anchor]': 'anchor() ? "true" : "false"',
    '[class]': 'classes()',
  },
  exportAs: 'uiMessageScrollerItem',
})
export class UiMessageScrollerItem {
  /** Stable row id used by `scrollToMessage`, `visibleMessageIds` and prepend preservation. */
  readonly messageId = input<string>()
  /** Marks the row as a turn boundary that anchors newly appended turns. */
  readonly anchor = input(false, { transform: booleanAttribute })
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(messageScrollerItemVariants(), this.class()))
}

/** Scrolls to an edge. Inert and out of the tab order when there is nothing to scroll toward. */
@Component({
  selector: '[ui-message-scroller-button]',
  imports: [NgIcon],
  template: `
    <ng-icon name="lucideArrowDown" aria-hidden="true" />
    <ng-content />
    @if (!hasLabel) {
      <span class="sr-only">{{ direction() === 'end' ? 'Scroll to end' : 'Scroll to start' }}</span>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideArrowDown })],
  host: {
    type: 'button',
    'data-slot': 'message-scroller-button',
    '[attr.data-direction]': 'direction()',
    '[attr.data-active]': 'active() ? "true" : "false"',
    '[attr.inert]': 'active() ? null : ""',
    '[attr.tabindex]': 'active() ? null : -1',
    '[class]': 'classes()',
    '(click)': 'onClick()',
  },
  exportAs: 'uiMessageScrollerButton',
})
export class UiMessageScrollerButton {
  private readonly scroller = inject(UiMessageScrollerService)

  readonly direction = input<UiMessageScrollerDirection>('end')
  readonly class = input<ClassValue>('')

  protected readonly hasLabel =
    !!inject(new HostAttributeToken('aria-label'), { optional: true }) ||
    !!inject(new HostAttributeToken('aria-labelledby'), { optional: true })

  protected readonly active = computed(() => this.scroller.scrollable()[this.direction()])
  protected readonly classes = computed(() =>
    mergeClasses(messageScrollerButtonVariants({ direction: this.direction() }), this.class()),
  )

  protected onClick(): void {
    const options = { behavior: 'smooth' } as const
    if (this.direction() === 'end') {
      this.scroller.scrollToEnd(options)
    } else {
      this.scroller.scrollToStart(options)
    }
  }
}
