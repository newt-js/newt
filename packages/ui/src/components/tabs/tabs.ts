import { Directionality }          from '@angular/cdk/bidi'
import { NgTemplateOutlet }        from '@angular/common'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { InjectionToken }          from '@angular/core'
import type { TemplateRef }        from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { booleanAttribute }        from '@angular/core'
import { computed }                from '@angular/core'
import { contentChildren }         from '@angular/core'
import { forwardRef }              from '@angular/core'
import { inject }                  from '@angular/core'
import { input }                   from '@angular/core'
import { isDevMode }               from '@angular/core'
import { output }                  from '@angular/core'
import { signal }                  from '@angular/core'
import { viewChild }               from '@angular/core'
import { NgIcon }                  from '@ng-icons/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { UiId }                    from '../../core'
import { mergeClasses }            from '../../utils/merge-classes'
import type { UiTabVariants }      from './tabs.variants'
import { tabButtonVariants }       from './tabs.variants'
import { tabContainerVariants }    from './tabs.variants'
import { tabNavVariants }          from './tabs.variants'

/** The group a tab belongs to: the nearest `ui-tab-group` around it, so a nested group keeps its own tabs. */
const UI_TAB_GROUP = new InjectionToken<object>('UiTabGroup')

@Component({
  selector: 'ui-tab',
  template: `
    <ng-template #content>
      <ng-content />
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'tab',
  },
  exportAs: 'uiTab',
})
export class UiTab {
  readonly label = input.required<string>()
  readonly icon = input<string | undefined>(undefined)
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly contentTemplate = viewChild.required<TemplateRef<unknown>>('content')
  readonly group = inject(UI_TAB_GROUP, { optional: true })
}

@Component({
  selector: 'ui-tab-group',
  imports: [NgTemplateOutlet, NgIcon],
  template: `
    <nav
      [class]="navClasses()"
      role="tablist"
      [attr.aria-orientation]="orientation()"
      [attr.data-variant]="variant()"
    >
      @for (tab of tabs(); track $index; let index = $index) {
        <button
          type="button"
          role="tab"
          [attr.id]="tabId(index)"
          [attr.aria-selected]="activeTabIndex() === index"
          [attr.data-active]="activeTabIndex() === index ? '' : null"
          [attr.tabindex]="activeTabIndex() === index ? 0 : -1"
          [attr.aria-controls]="panelId(index)"
          [disabled]="disabled() || tab.disabled()"
          (click)="setActiveTab(index)"
          (keydown)="onKeydown($event)"
          [class]="buttonClasses()"
        >
          @if (tab.icon()) {
            <ng-icon [name]="tab.icon()!" />
          }
          {{ tab.label() }}
        </button>
      }
    </nav>

    <!-- Matched by role, not by the cn-tabs-panel marker: an install replaces markers with the style's classes. -->
    <div class="flex-1 not-has-[[role=tabpanel]:not([hidden]):not(:empty)]:hidden">
      @for (tab of tabs(); track $index; let index = $index) {
        <div
          role="tabpanel"
          [attr.id]="panelId(index)"
          [attr.aria-labelledby]="tabId(index)"
          [attr.tabindex]="0"
          [hidden]="activeTabIndex() !== index"
          class="cn-tabs-panel outline-none"
        >
          <ng-container [ngTemplateOutlet]="tab.contentTemplate()" />
        </div>
      }
    </div>
  `,
  providers: [{ provide: UI_TAB_GROUP, useExisting: forwardRef(() => UiTabGroup) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'tab-group',
    '[class]': 'containerClasses()',
    '[attr.data-orientation]': 'orientation()',
  },
  hostDirectives: [UiId],
  exportAs: 'uiTabGroup',
})
export class UiTabGroup {
  /** Scopes the tab and panel ids, which repeat for every group on the page when built from the index alone. */
  private readonly uniqueId = inject(UiId)

  private readonly directionality = inject(Directionality, { optional: true })

  private readonly tabComponents = contentChildren(UiTab, { descendants: true })

  // Descendants, so tabs inside wrappers count; but a nested group's tabs are its own, not this group's.
  protected readonly tabs = computed(() => this.tabComponents().filter(tab => tab.group === this))
  protected readonly activeTabIndex = signal<number>(0)

  protected tabId(index: number): string {
    return `${this.uniqueId.id()}-tab-${index}`
  }

  protected panelId(index: number): string {
    return `${this.uniqueId.id()}-tabpanel-${index}`
  }

  protected readonly tabChange = output<{
    index: number
    label: string
    tab: UiTab
  }>()

  protected readonly deselect = output<{
    index: number
    label: string
    tab: UiTab
  }>()

  readonly variant = input<UiTabVariants['variant']>('default')
  readonly orientation = input<UiTabVariants['orientation']>('horizontal')
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly class = input<ClassValue>('')

  protected setActiveTab(index: number) {
    const currentTab = this.tabs()[this.activeTabIndex()]
    if (index !== this.activeTabIndex() && currentTab) {
      this.deselect.emit({
        index: this.activeTabIndex(),
        label: currentTab.label(),
        tab: currentTab,
      })
    }

    this.activeTabIndex.set(index)
    const activeTabComponent = this.tabs()[index]
    if (activeTabComponent) {
      this.tabChange.emit({
        index,
        label: activeTabComponent.label(),
        tab: activeTabComponent,
      })
    }
  }

  protected readonly containerClasses = computed(() =>
    mergeClasses(tabContainerVariants({ orientation: this.orientation() }), this.class()),
  )

  protected readonly navClasses = computed(() => tabNavVariants({ variant: this.variant() }))

  protected readonly buttonClasses = computed(() => tabButtonVariants())

  /**
   * Roving arrow-key navigation. In a horizontal list the keys follow the visual order, so ArrowRight moves to the
   * previous tab in RTL. Moving focus also activates the tab (automatic activation).
   */
  protected onKeydown(event: KeyboardEvent): void {
    const target = this.nextTabIndex(event.key)
    if (target === undefined) {
      return
    }

    event.preventDefault()
    this.setActiveTab(target)
    const buttons =
      (event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLButtonElement>(':scope > button') ?? []
    buttons[target]?.focus()
  }

  private nextTabIndex(key: string): number | undefined {
    const tabs = this.tabs()
    if (this.disabled()) {
      return undefined
    }
    const enabled = tabs.map((_, index) => index).filter(index => !tabs[index].disabled())
    if (enabled.length === 0) {
      return undefined
    }

    if (key === 'Home') {
      return enabled[0]
    }
    if (key === 'End') {
      return enabled[enabled.length - 1]
    }

    const rtl = this.directionality?.value === 'rtl'
    let step = 0
    if (this.orientation() === 'vertical') {
      step = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0
    } else if (key === 'ArrowRight') {
      step = rtl ? -1 : 1
    } else if (key === 'ArrowLeft') {
      step = rtl ? 1 : -1
    }
    if (step === 0) {
      return undefined
    }

    const position = enabled.indexOf(this.activeTabIndex())
    const from = position === -1 ? (step > 0 ? -1 : 0) : position
    return enabled[(from + step + enabled.length) % enabled.length]
  }

  selectTabByIndex(index: number): void {
    if (index >= 0 && index < this.tabs().length) {
      this.setActiveTab(index)
    } else {
      if (isDevMode()) {
        console.warn(`Index ${index} outside the range of available tabs.`)
      }
    }
  }
}
