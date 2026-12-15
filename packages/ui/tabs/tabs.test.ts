import { Directionality }          from '@angular/cdk/bidi'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { Type }               from '@angular/core'
import { signal }                  from '@angular/core'
import { By }                      from '@angular/platform-browser'
import { noopFn }                  from '@newt-js/ui/core'
import { render }                  from '@testing-library/angular'
import { Subject }                 from 'rxjs'
// --------------------------------------------------------
import { UiTab }                   from './tabs'
import { UiTabGroup }              from './tabs'

const getHostComponent = (orientation: 'horizontal' | 'vertical' = 'horizontal'): Type<unknown> => {
  @Component({
    imports: [UiTabGroup, UiTab],
    template: `
      <ui-tab-group [orientation]="orientation">
        <ui-tab label="First">First content</ui-tab>
        <ui-tab label="Second">Second content</ui-tab>
        <ui-tab label="Third">Third content</ui-tab>
      </ui-tab-group>
    `,
    changeDetection: ChangeDetectionStrategy.Eager,
  })
  class TestHostComponent {
    orientation = orientation
  }
  return TestHostComponent
}

describe('UiTabGroup', () => {
  afterEach(() => {
    jest.clearAllMocks()
  })

  it('creates the component', async () => {
    const { fixture } = await render(getHostComponent())

    const hostComponent = fixture.componentInstance
    fixture.detectChanges()

    expect(hostComponent).toBeTruthy()
  })

  it('selects first tab by default', async () => {
    const { fixture } = await render(getHostComponent())
    fixture.detectChanges()

    const tabGroup = fixture.debugElement.query(By.directive(UiTabGroup)).componentInstance
    expect(tabGroup.activeTabIndex()).toBe(0)
  })

  it('changes active tab index when setActiveTab is called', async () => {
    const { fixture } = await render(getHostComponent())
    fixture.detectChanges()

    const tabGroup = fixture.debugElement.query(By.directive(UiTabGroup)).componentInstance
    const emitSpy = jest.spyOn(tabGroup.tabChange, 'emit')

    tabGroup.setActiveTab(1)
    fixture.detectChanges()

    expect(tabGroup.activeTabIndex()).toBe(1)
    expect(emitSpy).toHaveBeenCalled()
    const call = emitSpy.mock.calls[0][0] as { index: number, label: string, tab: unknown }
    expect(call.index).toBe(1)
    expect(call.label).toBe('Second')
  })

  it('emits deselect when switching from active tab', async () => {
    const { fixture } = await render(getHostComponent())
    fixture.detectChanges()

    const tabGroup = fixture.debugElement.query(By.directive(UiTabGroup)).componentInstance

    tabGroup.setActiveTab(1)
    fixture.detectChanges()

    const emitSpy = jest.spyOn(tabGroup.deselect, 'emit')

    tabGroup.setActiveTab(2)
    fixture.detectChanges()

    expect(emitSpy).toHaveBeenCalled()
    const call = emitSpy.mock.calls[0][0] as { index: number, label: string, tab: unknown }
    expect(call.index).toBe(1)
    expect(call.label).toBe('Second')
  })

  it('shows correct tabpanel content when tab is selected', async () => {
    const { fixture } = await render(getHostComponent())
    fixture.detectChanges()

    const tabGroup = fixture.debugElement.query(By.directive(UiTabGroup)).componentInstance
    const tabPanels = fixture.debugElement.queryAll(By.css('[role="tabpanel"]'))

    expect(tabPanels[0].nativeElement.hasAttribute('hidden')).toBeFalsy()
    expect(tabPanels[1].nativeElement.hasAttribute('hidden')).toBeTruthy()
    expect(tabPanels[2].nativeElement.hasAttribute('hidden')).toBeTruthy()

    tabGroup.setActiveTab(1)
    fixture.detectChanges()

    const updatedTabPanels = fixture.debugElement.queryAll(By.css('[role="tabpanel"]'))
    expect(updatedTabPanels[0].nativeElement.hasAttribute('hidden')).toBeTruthy()
    expect(updatedTabPanels[1].nativeElement.hasAttribute('hidden')).toBeFalsy()
    expect(updatedTabPanels[2].nativeElement.hasAttribute('hidden')).toBeTruthy()
  })

  // Two groups on one page must not both emit tab-0 / tabpanel-0, or aria-controls points at both.
  it('scopes tab and panel ids to each group and keeps them paired', async () => {
    @Component({
      imports: [UiTabGroup, UiTab],
      template: `
        <ui-tab-group>
          <ui-tab label="A">A</ui-tab>
          <ui-tab label="B">B</ui-tab>
        </ui-tab-group>
        <ui-tab-group>
          <ui-tab label="C">C</ui-tab>
          <ui-tab label="D">D</ui-tab>
        </ui-tab-group>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TwoGroupsHostComponent {}

    const { container } = await render(TwoGroupsHostComponent)

    const ids = [...container.querySelectorAll('[role="tab"], [role="tabpanel"]')].map(element => element.id)
    expect(ids).toHaveLength(8)
    expect(new Set(ids).size).toBe(8)

    for (const tab of container.querySelectorAll('[role="tab"]')) {
      const panel = container.querySelector(`#${tab.getAttribute('aria-controls')}`)
      expect(panel?.getAttribute('role')).toBe('tabpanel')
      expect(panel?.getAttribute('aria-labelledby')).toBe(tab.id)
    }
  })

  it('leaves a nested group its own tabs', async () => {
    @Component({
      imports: [UiTabGroup, UiTab],
      template: `
        <ui-tab-group data-testid="outer">
          <ui-tab label="Outer A">
            <ui-tab-group>
              <ui-tab label="Inner 1">1</ui-tab>
              <ui-tab label="Inner 2">2</ui-tab>
            </ui-tab-group>
          </ui-tab>
          <ui-tab label="Outer B">B</ui-tab>
        </ui-tab-group>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class NestedGroupsHostComponent {}

    const { container } = await render(NestedGroupsHostComponent)

    const outerList = container.querySelector('[data-testid="outer"] > [role="tablist"]')
    const outerTabs = [...(outerList?.querySelectorAll(':scope > [role="tab"]') ?? [])].map(tab =>
      tab.textContent?.trim(),
    )
    expect(outerTabs).toEqual(['Outer A', 'Outer B'])
    expect(container.querySelectorAll('[role="tab"]')).toHaveLength(4)
  })

  it('applies horizontal layout classes by default', async () => {
    const { fixture } = await render(getHostComponent('horizontal'))
    fixture.detectChanges()

    const host = fixture.debugElement.query(By.directive(UiTabGroup)).nativeElement as HTMLElement
    expect(host.className).toContain('flex-col')
    expect(host.getAttribute('data-orientation')).toBe('horizontal')
  })

  it('applies vertical layout classes when orientation is vertical', async () => {
    const { fixture } = await render(getHostComponent('vertical'))
    fixture.detectChanges()

    const host = fixture.debugElement.query(By.directive(UiTabGroup)).nativeElement as HTMLElement
    expect(host.className).toContain('flex-row')
    expect(host.getAttribute('data-orientation')).toBe('vertical')
  })

  it('marks the active button with data-active', async () => {
    const { fixture } = await render(getHostComponent())
    fixture.detectChanges()

    const tabGroup = fixture.debugElement.query(By.directive(UiTabGroup)).componentInstance
    tabGroup.setActiveTab(1)
    fixture.detectChanges()

    const buttons = fixture.debugElement.queryAll(By.css('button[role="tab"]'))
    expect((buttons[0].nativeElement as HTMLElement).hasAttribute('data-active')).toBe(false)
    expect((buttons[1].nativeElement as HTMLElement).hasAttribute('data-active')).toBe(true)
  })

  it('has selectTabByIndex method', async () => {
    const { fixture } = await render(getHostComponent())
    fixture.detectChanges()

    const tabGroup = fixture.debugElement.query(By.directive(UiTabGroup)).componentInstance

    tabGroup.selectTabByIndex(2)
    fixture.detectChanges()

    expect(tabGroup.activeTabIndex()).toBe(2)
  })

  it('warns when selectTabByIndex is called with out of range index', async () => {
    const { fixture } = await render(getHostComponent())
    fixture.detectChanges()

    const tabGroup = fixture.debugElement.query(By.directive(UiTabGroup)).componentInstance
    const consoleWarn = jest.spyOn(console, 'warn').mockImplementation(noopFn)

    tabGroup.selectTabByIndex(10)
    fixture.detectChanges()

    expect(consoleWarn).toHaveBeenCalledWith('Index 10 outside the range of available tabs.')
    consoleWarn.mockRestore()
  })

  it('applies default variant pill classes on nav element', async () => {
    @Component({
      imports: [UiTabGroup, UiTab],
      template: `
        <ui-tab-group>
          <ui-tab label="First">First</ui-tab>
          <ui-tab label="Second">Second</ui-tab>
        </ui-tab-group>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class Host {}

    const { fixture } = await render(Host)
    fixture.detectChanges()

    const nav = fixture.debugElement.query(By.css('nav[role="tablist"]')).nativeElement as HTMLElement
    expect(nav.className).toContain('bg-muted')
    expect(nav.className).toContain('rounded-lg')
    expect(nav.getAttribute('data-variant')).toBe('default')
  })

  it('applies line variant classes on nav element', async () => {
    @Component({
      imports: [UiTabGroup, UiTab],
      template: `
        <ui-tab-group variant="line">
          <ui-tab label="First">First</ui-tab>
          <ui-tab label="Second">Second</ui-tab>
        </ui-tab-group>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class Host {}

    const { fixture } = await render(Host)
    fixture.detectChanges()

    const nav = fixture.debugElement.query(By.css('nav[role="tablist"]')).nativeElement as HTMLElement
    expect(nav.className).toContain('bg-transparent')
    expect(nav.className).not.toContain('bg-muted')
    expect(nav.getAttribute('data-variant')).toBe('line')
  })

  it('disables individual tab button when disabled is true on ui-tab', async () => {
    @Component({
      imports: [UiTabGroup, UiTab],
      template: `
        <ui-tab-group>
          <ui-tab label="Enabled">A</ui-tab>
          <ui-tab label="Disabled" [disabled]="true">B</ui-tab>
        </ui-tab-group>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class Host {}

    const { fixture } = await render(Host)
    fixture.detectChanges()

    const buttons = fixture.debugElement.queryAll(By.css('button[role="tab"]'))
    expect((buttons[0].nativeElement as HTMLButtonElement).disabled).toBe(false)
    expect((buttons[1].nativeElement as HTMLButtonElement).disabled).toBe(true)
  })

  it('disables all tab buttons when disabled is true on ui-tab-group', async () => {
    @Component({
      imports: [UiTabGroup, UiTab],
      template: `
        <ui-tab-group [disabled]="true">
          <ui-tab label="One">A</ui-tab>
          <ui-tab label="Two">B</ui-tab>
        </ui-tab-group>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class Host {}

    const { fixture } = await render(Host)
    fixture.detectChanges()

    const buttons = fixture.debugElement.queryAll(By.css('button[role="tab"]'))
    buttons.forEach(btn => {
      expect((btn.nativeElement as HTMLButtonElement).disabled).toBe(true)
    })
  })
})

describe('UiTab', () => {
  it('creates the component', async () => {
    @Component({
      imports: [UiTab],
      template: `
        <ui-tab label="Test">Content</ui-tab>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const { fixture } = await render(TestHostComponent)
    fixture.detectChanges()

    const tabComponent = fixture.debugElement.query(By.directive(UiTab)).componentInstance
    expect(tabComponent).toBeTruthy()
  })

  it('has required label input', async () => {
    @Component({
      imports: [UiTab],
      template: `
        <ui-tab label="My Tab">Content</ui-tab>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const { fixture } = await render(TestHostComponent)
    fixture.detectChanges()

    const tabComponent = fixture.debugElement.query(By.directive(UiTab)).componentInstance
    expect(tabComponent.label()).toBe('My Tab')
  })

  describe('keyboard navigation', () => {
    const directionality = (value: 'ltr' | 'rtl') => ({
      provide: Directionality,
      useValue: { value, valueSignal: signal(value), change: new Subject() },
    })

    const press = (fixture: { nativeElement: HTMLElement, detectChanges: () => void }, key: string) => {
      // keys reach the component from the focused tab, which is the active one
      const activeTab = fixture.nativeElement.querySelector('[role="tab"][tabindex="0"]') as HTMLElement
      activeTab.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      fixture.detectChanges()
    }
    const selected = (fixture: { nativeElement: HTMLElement }) =>
      Array.from(fixture.nativeElement.querySelectorAll('[role="tab"]')).findIndex(
        tab => tab.getAttribute('aria-selected') === 'true',
      )

    it('moves with ArrowRight to the next tab in LTR', async () => {
      const { fixture } = await render(getHostComponent(), { providers: [directionality('ltr')] })
      press(fixture, 'ArrowRight')
      expect(selected(fixture)).toBe(1)
      press(fixture, 'ArrowLeft')
      expect(selected(fixture)).toBe(0)
    })

    it('moves with ArrowLeft to the next tab in RTL (visual order)', async () => {
      const { fixture } = await render(getHostComponent(), { providers: [directionality('rtl')] })
      press(fixture, 'ArrowLeft')
      expect(selected(fixture)).toBe(1)
      press(fixture, 'ArrowRight')
      expect(selected(fixture)).toBe(0)
    })

    it('wraps around and supports Home and End', async () => {
      const { fixture } = await render(getHostComponent(), { providers: [directionality('ltr')] })
      press(fixture, 'ArrowLeft')
      expect(selected(fixture)).toBe(2)
      press(fixture, 'Home')
      expect(selected(fixture)).toBe(0)
      press(fixture, 'End')
      expect(selected(fixture)).toBe(2)
    })

    it('uses ArrowDown and ArrowUp in a vertical list regardless of direction', async () => {
      const { fixture } = await render(getHostComponent('vertical'), { providers: [directionality('rtl')] })
      press(fixture, 'ArrowDown')
      expect(selected(fixture)).toBe(1)
      press(fixture, 'ArrowRight')
      expect(selected(fixture)).toBe(1)
    })
  })
})
