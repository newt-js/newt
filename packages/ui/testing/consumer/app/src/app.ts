// The one file that names @newt-js/ui: its entries, selectors and inputs. The test finds what it checks by the ids
// given here, by ARIA roles and by data-slot, so a rename of the library changes this file alone.
import type { ApplicationConfig } from '@angular/core'
import { Component }              from '@angular/core'
import { inject }                 from '@angular/core'
import { signal }                 from '@angular/core'
import { FormsModule }            from '@angular/forms'
import { UiButton }               from '@newt-js/ui/button'
import { UiCarousel }             from '@newt-js/ui/carousel'
import { UiCarouselContent }      from '@newt-js/ui/carousel'
import { UiCarouselItem }         from '@newt-js/ui/carousel'
import { UiCheckbox }             from '@newt-js/ui/checkbox'
import { provideUi }              from '@newt-js/ui/core'
import { UiDialogService }        from '@newt-js/ui/dialog'
import { UiInput }                from '@newt-js/ui/input'
import { UiSelect }               from '@newt-js/ui/select'
import { UiSelectItem }           from '@newt-js/ui/select'
import { UiTab }                  from '@newt-js/ui/tabs'
import { UiTabGroup }             from '@newt-js/ui/tabs'

export const appConfig: ApplicationConfig = { providers: [provideUi()] }

/** What the dialog shows. */
@Component({
  selector: 'app-greeting',
  template: '<p id="greeting">Hello from a dialog</p>',
})
class Greeting {}

@Component({
  selector: 'app-root',
  imports: [
    FormsModule,
    UiButton,
    UiCarousel,
    UiCarouselContent,
    UiCarouselItem,
    UiCheckbox,
    UiInput,
    UiSelect,
    UiSelectItem,
    UiTab,
    UiTabGroup,
  ],
  template: `
    <button id="count" ui-button (click)="clicks.set(clicks() + 1)">Count</button>
    <output id="clicks">{{ clicks() }}</output>

    <button id="open" ui-button variant="outline" (click)="open()">Open dialog</button>

    <ui-select id="fruit" [(value)]="fruit">
      <ui-select-item value="apple">Apple</ui-select-item>
      <ui-select-item value="pear">Pear</ui-select-item>
    </ui-select>
    <output id="fruit-value">{{ fruit() }}</output>

    <input id="name" ui-input [(ngModel)]="name" />
    <output id="name-value">{{ name() }}</output>

    <ui-checkbox id="agree" [(ngModel)]="agreed">Agree</ui-checkbox>
    <output id="agree-value">{{ agreed() }}</output>

    <ui-tab-group id="tabs">
      <ui-tab label="First"><p id="first">First panel</p></ui-tab>
      <ui-tab label="Second"><p id="second">Second panel</p></ui-tab>
    </ui-tab-group>

    <ui-carousel id="slides" (inited)="slidesReady.set(true)">
      <ui-carousel-content>
        <ui-carousel-item>One</ui-carousel-item>
        <ui-carousel-item>Two</ui-carousel-item>
      </ui-carousel-content>
    </ui-carousel>
    <output id="slides-ready">{{ slidesReady() }}</output>
  `,
})
export class App {
  private readonly dialog = inject(UiDialogService)

  protected readonly clicks = signal(0)
  protected readonly fruit = signal<string | string[]>('apple')
  protected readonly name = signal('')
  protected readonly agreed = signal(false)
  protected readonly slidesReady = signal(false)

  protected open(): void {
    this.dialog.create({ title: 'Greeting', content: Greeting, hideFooter: true })
  }
}
