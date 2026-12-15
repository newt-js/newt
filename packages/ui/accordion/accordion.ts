import type { AfterContentInit }   from '@angular/core'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ViewEncapsulation }       from '@angular/core'
import { booleanAttribute }        from '@angular/core'
import { computed }                from '@angular/core'
import { contentChildren }         from '@angular/core'
import { input }                   from '@angular/core'
import { mergeClasses }            from '@newt-js/ui/core'
import type { ClassValue }         from 'clsx'
// --------------------------------------------------------
import { UiAccordionItem }         from './accordion-item'
import { accordionVariants }       from './accordion.variants'

@Component({
  selector: 'ui-accordion, [ui-accordion]',
  template: `
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    'data-slot': 'accordion',
    '[class]': 'classes()',
  },
  exportAs: 'uiAccordion',
})
export class UiAccordion implements AfterContentInit {
  readonly items = contentChildren(UiAccordionItem)

  readonly class = input<ClassValue>('')
  /** Several items open at once instead of one. */
  readonly multiple = input(false, { transform: booleanAttribute })
  readonly collapsible = input<boolean>(true)
  readonly defaultValue = input<string | string[]>('')

  private readonly openValues = computed(() => {
    const value = this.defaultValue()
    if (typeof value === 'string') {
      return value ? [value] : []
    } else if (!this.multiple()) {
      throw new Error('An array of default values needs multiple')
    }
    return value
  })

  protected readonly classes = computed(() => mergeClasses(accordionVariants(), this.class()))

  ngAfterContentInit(): void {
    for (const item of this.items()) {
      item.accordion = this
      item.isOpen.set(this.openValues().includes(item.value()))
    }
  }

  toggleItem(selectedItem: UiAccordionItem): void {
    if (this.multiple()) {
      this.toggleForMultiple(selectedItem)
    } else {
      this.toggleForSingle(selectedItem)
    }
  }

  private toggleForSingle(selectedItem: UiAccordionItem): void {
    const isClosing = selectedItem.isOpen()

    if (isClosing && !this.collapsible()) {
      return
    }

    for (const item of this.items()) {
      const shouldBeOpen = item === selectedItem ? !item.isOpen() : false
      item.isOpen.set(shouldBeOpen)
    }
  }

  private toggleForMultiple(selectedItem: UiAccordionItem): void {
    const isClosing = selectedItem.isOpen()
    if (isClosing && !this.collapsible() && this.countOpenItems() <= 1) {
      return
    }

    selectedItem.isOpen.update(v => !v)
  }

  private countOpenItems(): number {
    return this.items().reduce((counter, item) => (item.isOpen() ? ++counter : counter), 0)
  }
}
