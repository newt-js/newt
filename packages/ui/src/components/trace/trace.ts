import { isPlatformBrowser }               from '@angular/common'
import { ChangeDetectionStrategy }         from '@angular/core'
import { Component }                       from '@angular/core'
import { DestroyRef }                      from '@angular/core'
import { ElementRef }                      from '@angular/core'
import { PLATFORM_ID }                     from '@angular/core'
import { ViewEncapsulation }               from '@angular/core'
import { booleanAttribute }                from '@angular/core'
import { computed }                        from '@angular/core'
import { effect }                          from '@angular/core'
import { inject }                          from '@angular/core'
import { input }                           from '@angular/core'
import { signal }                          from '@angular/core'
import { untracked }                       from '@angular/core'
import { NgIcon }                          from '@ng-icons/core'
import { provideIcons }                    from '@ng-icons/core'
import { lucideChevronRight }              from '@ng-icons/lucide'
import type { ClassValue }                 from 'clsx'
// --------------------------------------------------------
import { mergeClasses }                    from '../../utils/merge-classes'
import { UiCollapsible }                   from '../collapsible/collapsible'
import { UiCollapsibleContent }            from '../collapsible/collapsible'
import { UiCollapsibleTrigger }            from '../collapsible/collapsible'
import type { UiTraceStatus }              from './trace.variants'
import { traceChevronVariants }            from './trace.variants'
import { traceCollapsibleContentVariants } from './trace.variants'
import { traceCollapsibleTriggerVariants } from './trace.variants'
import { traceCollapsibleVariants }        from './trace.variants'
import { traceDescriptionVariants }        from './trace.variants'
import { traceIconVariants }               from './trace.variants'
import { traceLineVariants }               from './trace.variants'
import { traceTitleVariants }              from './trace.variants'
import { traceVariants }                   from './trace.variants'

@Component({
  selector: 'ui-trace, [ui-trace]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'trace',
    '[class]': 'classes()',
  },
  exportAs: 'uiTrace',
})
export class UiTrace {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(traceVariants(), this.class()))
}

/**
 * One row. It is never interactive on its own, so it renders as a span-like box and is not a tab stop:
 * wrap it in a collapsible trigger, a link or a dialog/sheet/drawer/popover trigger to make it do something.
 */
@Component({
  selector: 'ui-trace-line, [ui-trace-line]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'trace-line',
    '[attr.data-status]': 'status()',
    '[class]': 'classes()',
  },
  exportAs: 'uiTraceLine',
})
export class UiTraceLine {
  readonly status = input<UiTraceStatus>()
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() =>
    mergeClasses(traceLineVariants({ status: this.status() }), this.class()),
  )
}

@Component({
  selector: 'ui-trace-icon, [ui-trace-icon]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'trace-icon',
    'aria-hidden': 'true',
    '[class]': 'classes()',
  },
  exportAs: 'uiTraceIcon',
})
export class UiTraceIcon {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(traceIconVariants(), this.class()))
}

@Component({
  selector: 'ui-trace-title, [ui-trace-title]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'trace-title',
    '[class]': 'classes()',
  },
  exportAs: 'uiTraceTitle',
})
export class UiTraceTitle {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(traceTitleVariants(), this.class()))
}

@Component({
  selector: 'ui-trace-description, [ui-trace-description]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'trace-description',
    '[class]': 'classes()',
  },
  exportAs: 'uiTraceDescription',
})
export class UiTraceDescription {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(traceDescriptionVariants(), this.class()))
}

/** An expandable row. State, ids and `aria-*` come from `ui-collapsible`, applied here as a host directive. */
@Component({
  selector: 'ui-trace-collapsible, [ui-trace-collapsible]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    '[class]': 'classes()',
  },
  hostDirectives: [{ directive: UiCollapsible, inputs: ['open'], outputs: ['openChange'] }],
  exportAs: 'uiTraceCollapsible',
})
export class UiTraceCollapsible {
  readonly class = input<ClassValue>('')

  protected readonly classes = computed(() => mergeClasses(traceCollapsibleVariants(), this.class()))
}

/**
 * Wraps its content in a real `<button>`, so the line inside never nests an interactive element, and appends
 * the chevron. The host itself is layout-neutral (`display: contents`); `class` styles the button.
 */
@Component({
  selector: 'ui-trace-collapsible-trigger, [ui-trace-collapsible-trigger]',
  imports: [NgIcon, UiCollapsibleTrigger, UiTraceIcon],
  template: `
    <button ui-collapsible-trigger type="button" [class]="classes()">
      <ng-content />
      <ui-trace-icon>
        <ng-icon name="lucideChevronRight" [class]="chevronClasses" />
      </ui-trace-icon>
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  viewProviders: [provideIcons({ lucideChevronRight })],
  host: {
    'data-slot': 'trace-collapsible-trigger',
    class: 'contents',
  },
  exportAs: 'uiTraceCollapsibleTrigger',
})
export class UiTraceCollapsibleTrigger {
  readonly class = input<ClassValue>('')

  protected readonly chevronClasses = traceChevronVariants()
  protected readonly classes = computed(() => mergeClasses(traceCollapsibleTriggerVariants(), this.class()))
}

/**
 * The detail revealed by the trigger. Closed content stays out of the DOM unless `keepMounted` is set; it
 * leaves once the collapse animation has finished, never mid-way.
 */
@Component({
  selector: 'ui-trace-collapsible-content, [ui-trace-collapsible-content]',
  imports: [UiCollapsibleContent],
  template: `
    <ui-collapsible-content (transitionend)="onTransitionEnd($event)">
      <div data-slot="trace-collapsible-content-inner" [class]="innerClasses()">
        @if (mounted()) {
          <ng-content />
        }
      </div>
    </ui-collapsible-content>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'trace-collapsible-content',
    class: 'block min-w-0',
  },
  exportAs: 'uiTraceCollapsibleContent',
})
export class UiTraceCollapsibleContent {
  private readonly collapsible = inject(UiCollapsible)

  readonly keepMounted = input(false, { transform: booleanAttribute })
  readonly class = input<ClassValue>('')

  /** Flips to `true` once the collapse has finished; opening flips it back. */
  private readonly settledClosed = signal(!this.collapsible.isOpen())

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef)
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID))
  private settleTimer: ReturnType<typeof setTimeout> | undefined

  protected readonly mounted = computed(() => this.keepMounted() || this.collapsible.isOpen() || !this.settledClosed())
  protected readonly innerClasses = computed(() => mergeClasses(traceCollapsibleContentVariants(), this.class()))

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clearSettleTimer())

    effect(() => {
      if (this.collapsible.isOpen()) {
        this.clearSettleTimer()
        this.settledClosed.set(false)
      } else if (!untracked(this.settledClosed)) {
        this.scheduleSettle()
      }
    })
  }

  protected onTransitionEnd(event: TransitionEvent): void {
    if (event.target === event.currentTarget && event.propertyName !== 'visibility') {
      this.settle()
    }
  }

  /**
   * `transitionend` is the fast path, but it never fires when the collapse does not animate (a `transition: none`
   * override, or a browser that does not interpolate `grid-template-rows`). So the same close also arms a timer sized
   * from the panel's computed transition, which is 0 (settle now) when there is none.
   */
  private scheduleSettle(): void {
    this.clearSettleTimer()
    const panel = this.isBrowser ? this.host.nativeElement.querySelector('[data-slot="collapsible-content"]') : null
    const duration = panel ? this.transitionTime(getComputedStyle(panel)) : 0

    if (duration <= 0) {
      this.settle()
      return
    }
    this.settleTimer = setTimeout(() => this.settle(), duration + 50)
  }

  private settle(): void {
    if (!this.collapsible.isOpen()) {
      this.clearSettleTimer()
      this.settledClosed.set(true)
    }
  }

  private clearSettleTimer(): void {
    clearTimeout(this.settleTimer)
    this.settleTimer = undefined
  }

  /** Longest `delay + duration` among the element's transitions, in ms. */
  private transitionTime(style: CSSStyleDeclaration): number {
    const toMs = (list: string): number[] =>
      list
        .split(',')
        .map(value => value.trim())
        .filter(Boolean)
        .map(value => (value.endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000) || 0)
    const durations = toMs(style.transitionDuration)
    const delays = toMs(style.transitionDelay)

    return Math.max(0, ...durations.map((duration, index) => duration + (delays[index % (delays.length || 1)] ?? 0)))
  }
}
