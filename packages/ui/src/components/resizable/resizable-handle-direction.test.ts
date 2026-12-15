import { Directionality }          from '@angular/cdk/bidi'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { signal }                  from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { By }                      from '@angular/platform-browser'
import { EVENT_MANAGER_PLUGINS }   from '@angular/platform-browser'
import { Subject }                 from 'rxjs'
// --------------------------------------------------------
import { UiEventManagerPlugin }    from '../../core/provider/event-manager-plugins/event-manager-plugin'
import { UiResizable }             from './resizable'
import { UiResizableHandle }       from './resizable-handle'
import { UiResizablePanel }        from './resizable-panel'

@Component({
  imports: [UiResizable, UiResizablePanel, UiResizableHandle],
  template: `
    <ui-resizable [layout]="layout()">
      <ui-resizable-panel [defaultSize]="50">First</ui-resizable-panel>
      <ui-resizable-handle [handleIndex]="0" />
      <ui-resizable-panel [defaultSize]="50">Second</ui-resizable-panel>
    </ui-resizable>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class DirectionHostComponent {
  readonly layout = signal<'horizontal' | 'vertical'>('horizontal')
}

describe('UiResizableHandle direction', () => {
  let fixture: ComponentFixture<DirectionHostComponent>
  let handle: UiResizableHandle
  let resizable: UiResizable

  async function setup(direction: 'ltr' | 'rtl') {
    await TestBed.configureTestingModule({
      imports: [DirectionHostComponent],
      providers: [
        { provide: EVENT_MANAGER_PLUGINS, useClass: UiEventManagerPlugin, multi: true },
        {
          provide: Directionality,
          useValue: { value: direction, valueSignal: signal(direction), change: new Subject() },
        },
      ],
    }).compileComponents()
    fixture = TestBed.createComponent(DirectionHostComponent)
    fixture.detectChanges()
    handle = fixture.debugElement.query(By.directive(UiResizableHandle)).componentInstance
    resizable = fixture.debugElement.query(By.directive(UiResizable)).componentInstance
    Object.defineProperty(
      fixture.debugElement.query(By.directive(UiResizable)).nativeElement,
      'offsetWidth',
      {
        value: 1000,
        configurable: true,
      },
    )
  }

  const press = (key: string) => handle.handleKeyDown(new KeyboardEvent('keydown', { key }))

  describe('in RTL', () => {
    beforeEach(() => setup('rtl'))

    it('ArrowLeft grows the first panel, which sits on the right', () => {
      const [first, second] = resizable.panelSizes()

      press('ArrowLeft')

      expect(resizable.panelSizes()[0]).toBeGreaterThan(first)
      expect(resizable.panelSizes()[1]).toBeLessThan(second)
    })

    it('ArrowRight shrinks the first panel', () => {
      const [first] = resizable.panelSizes()

      press('ArrowRight')

      expect(resizable.panelSizes()[0]).toBeLessThan(first)
    })

    it('keeps the vertical arrow keys of a stacked group unchanged', () => {
      fixture.componentInstance.layout.set('vertical')
      fixture.detectChanges()
      const [first] = resizable.panelSizes()

      press('ArrowDown')

      expect(resizable.panelSizes()[0]).toBeGreaterThan(first)
    })
  })

  describe('in LTR', () => {
    beforeEach(() => setup('ltr'))

    it('ArrowLeft shrinks the first panel and ArrowRight grows it', () => {
      const [first] = resizable.panelSizes()

      press('ArrowLeft')
      expect(resizable.panelSizes()[0]).toBeLessThan(first)

      press('ArrowRight')
      press('ArrowRight')
      expect(resizable.panelSizes()[0]).toBeGreaterThan(first)
    })
  })
})
