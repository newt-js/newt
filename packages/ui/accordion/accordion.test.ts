import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { By }                      from '@angular/platform-browser'
import { render }                  from '@testing-library/angular'
// --------------------------------------------------------
import { UiAccordion }             from './accordion'
import { UiAccordionItem }         from './accordion-item'

const getHostComponent = (
  defValue: string | string[] = '',
  isMultiple = false,
  isCollapsible = true,
) => {
  @Component({
    imports: [UiAccordion, UiAccordionItem],
    template: `
      <ui-accordion [multiple]="multiple" [collapsible]="collapsible" [defaultValue]="defaultValue" class="w-full">
        <ui-accordion-item value="item-1">Text 1</ui-accordion-item>
        <ui-accordion-item value="item-2">Text 2</ui-accordion-item>
        <ui-accordion-item value="item-3">Text 3</ui-accordion-item>
      </ui-accordion>
    `,
    changeDetection: ChangeDetectionStrategy.Eager,
  })
  class TestHostComponent {
    multiple = isMultiple
    collapsible = isCollapsible
    defaultValue: string | string[] = defValue
  }
  return TestHostComponent
}

describe('UiAccordion', () => {
  afterEach(() => {
    jest.clearAllMocks()
  })

  it('should create the component', async () => {
    const { fixture } = await render(getHostComponent())

    const hostComponent = fixture.componentInstance
    fixture.detectChanges()

    expect(hostComponent).toBeTruthy()
  })

  it('should apply the class given to the host', async () => {
    const { fixture } = await render(getHostComponent())
    fixture.detectChanges()

    const hostElement: HTMLElement = fixture.debugElement.query(By.directive(UiAccordion)).nativeElement
    expect(hostElement).toHaveClass('w-full')
  })

  it('should open the default single item on init', async () => {
    const { fixture } = await render(getHostComponent('item-2'))
    fixture.detectChanges()

    const itemDebugElements = fixture.debugElement.queryAll(By.directive(UiAccordionItem))
    const itemInstances = itemDebugElements.map(debugEl => debugEl.componentInstance)

    const item2 = itemInstances.find(item => item.value() === 'item-2')
    expect(item2?.isOpen()).toBeTruthy()

    const item1 = itemInstances.find(item => item.value() === 'item-1')
    expect(item1?.isOpen()).toBeFalsy()
  })

  it('should throw error if wrong type and default value are set', async () => {
    // Angular logs the error as well as throwing it: the test asserts the log rather than print it.
    const error = jest.spyOn(console, 'error').mockImplementation(() => {})

    await expect(render(getHostComponent(['item-1', 'item-3']))).rejects.toThrow(
      new Error('An array of default values needs multiple'),
    )
    expect(error).toHaveBeenCalledWith(new Error('An array of default values needs multiple'))
  })

  it('should open multiple default items on init when multiple', async () => {
    const { fixture } = await render(getHostComponent(['item-1', 'item-3'], true))
    fixture.detectChanges()

    const itemDebugElements = fixture.debugElement.queryAll(By.directive(UiAccordionItem))
    const itemInstances = itemDebugElements.map(debugEl => debugEl.componentInstance)

    const item1 = itemInstances.find(item => item.value() === 'item-1')
    const item3 = itemInstances.find(item => item.value() === 'item-3')

    expect(item1?.isOpen()).toBeTruthy()
    expect(item3?.isOpen()).toBeTruthy()

    const item2 = itemInstances.find(item => item.value() === 'item-2')
    expect(item2?.isOpen()).toBeFalsy()
  })

  it('should open one item and close others when in single mode', async () => {
    const { fixture } = await render(getHostComponent())
    fixture.detectChanges()

    const itemDebugElements = fixture.debugElement.queryAll(By.directive(UiAccordionItem))
    const itemInstances = itemDebugElements.map(debugEl => debugEl.componentInstance)

    const item1 = itemInstances.find(item => item.value() === 'item-1')
    const item2 = itemInstances.find(item => item.value() === 'item-2')

    item1.toggle()

    expect(item1.isOpen()).toBeTruthy()

    item2.toggle()

    expect(item1.isOpen()).toBeFalsy()
    expect(item2.isOpen()).toBeTruthy()
  })

  it('should not close an open item in single mode if collapsible is false', async () => {
    const { fixture } = await render(getHostComponent(undefined, undefined, false))
    fixture.detectChanges()

    const itemDebugElements = fixture.debugElement.queryAll(By.directive(UiAccordionItem))
    const itemInstances = itemDebugElements.map(debugEl => debugEl.componentInstance)

    const item1 = itemInstances.find(item => item.value() === 'item-1')

    item1.toggle()
    item1.toggle()

    expect(item1.isOpen()).toBeTruthy()
  })

  it('should toggle items open and closed in multiple mode', async () => {
    const { fixture } = await render(getHostComponent([], true))
    fixture.detectChanges()

    const itemDebugElements = fixture.debugElement.queryAll(By.directive(UiAccordionItem))
    const itemInstances = itemDebugElements.map(debugEl => debugEl.componentInstance)

    const item1 = itemInstances.find(item => item.value() === 'item-1')
    const item3 = itemInstances.find(item => item.value() === 'item-3')

    item1.toggle()
    item3.toggle()

    expect(item1.isOpen()).toBeTruthy()
    expect(item3.isOpen()).toBeTruthy()

    item1.toggle()
    item3.toggle()

    expect(item1.isOpen()).toBeFalsy()
    expect(item3.isOpen()).toBeFalsy()
  })

  it('should prevent closing the last open item in multiple mode if collapsible is false', async () => {
    const { fixture } = await render(getHostComponent([], true, false))
    fixture.detectChanges()

    const itemDebugElements = fixture.debugElement.queryAll(By.directive(UiAccordionItem))
    const itemInstances = itemDebugElements.map(debugEl => debugEl.componentInstance)

    const item1 = itemInstances.find(item => item.value() === 'item-1')
    const item2 = itemInstances.find(item => item.value() === 'item-2')
    const item3 = itemInstances.find(item => item.value() === 'item-3')

    item1.toggle()
    item2.toggle()
    item3.toggle()

    expect(item1.isOpen()).toBeTruthy()
    expect(item2.isOpen()).toBeTruthy()
    expect(item3.isOpen()).toBeTruthy()

    item1.toggle()
    item3.toggle()
    item2.toggle()

    expect(item1.isOpen()).toBeFalsy()
    expect(item2.isOpen()).toBeTruthy()
    expect(item3.isOpen()).toBeFalsy()
  })
})
