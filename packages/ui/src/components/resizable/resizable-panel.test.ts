import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { By }                      from '@angular/platform-browser'
// --------------------------------------------------------
import { UiResizablePanel }        from './resizable-panel'

@Component({
  selector: 'test-panel-host',
  imports: [UiResizablePanel],
  template: `
    <ui-resizable-panel
      [defaultSize]="defaultSize"
      [min]="min"
      [max]="max"
      [collapsible]="collapsible"
      [resizable]="resizable"
      [class]="customClass"
    >
      <div>Panel Content</div>
    </ui-resizable-panel>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestPanelHostComponent {
  defaultSize: number | string | undefined = 50
  min: number | string = 10
  max: number | string = 90
  collapsible = false
  resizable = true
  customClass = ''
}

describe('UiResizablePanel', () => {
  let fixture: ComponentFixture<TestPanelHostComponent>
  let hostComponent: TestPanelHostComponent
  let panelComponent: UiResizablePanel
  let panelElement: HTMLElement

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestPanelHostComponent],
    }).compileComponents()

    fixture = TestBed.createComponent(TestPanelHostComponent)
    hostComponent = fixture.componentInstance
    fixture.detectChanges()

    panelComponent = fixture.debugElement.query(By.directive(UiResizablePanel)).componentInstance
    panelElement = fixture.debugElement.query(By.directive(UiResizablePanel)).nativeElement
  })

  describe('Component Creation', () => {
    it('should create', () => {
      expect(panelComponent).toBeTruthy()
    })

    it('should render panel content', () => {
      const content = panelElement.textContent?.trim()
      expect(content).toBe('Panel Content')
    })

    it('should have exportAs property', () => {
      const debugElement = fixture.debugElement.query(By.directive(UiResizablePanel))
      expect(debugElement.componentInstance).toBeTruthy()
    })
  })

  describe('Input Properties', () => {
    it('should set default size', () => {
      expect(panelComponent.defaultSize()).toBe(50)
    })

    it('should handle undefined default size', () => {
      hostComponent.defaultSize = undefined
      fixture.detectChanges()
      expect(panelComponent.defaultSize()).toBeUndefined()
    })

    it('should handle string default size', () => {
      hostComponent.defaultSize = '60%'
      fixture.detectChanges()
      expect(panelComponent.defaultSize()).toBe('60%')
    })

    it('should set min value', () => {
      expect(panelComponent.min()).toBe(10)
    })

    it('should set max value', () => {
      expect(panelComponent.max()).toBe(90)
    })

    it('should handle string min/max values', () => {
      hostComponent.min = '15%'
      hostComponent.max = '85%'
      fixture.detectChanges()

      expect(panelComponent.min()).toBe('15%')
      expect(panelComponent.max()).toBe('85%')
    })

    it('should set collapsible property', () => {
      expect(panelComponent.collapsible()).toBe(false)

      hostComponent.collapsible = true
      fixture.detectChanges()
      expect(panelComponent.collapsible()).toBe(true)
    })

    it('should set resizable property', () => {
      expect(panelComponent.resizable()).toBe(true)

      hostComponent.resizable = false
      fixture.detectChanges()
      expect(panelComponent.resizable()).toBe(false)
    })

    it('should handle transform inputs correctly', () => {
      hostComponent.collapsible = '' as any
      fixture.detectChanges()
      expect(panelComponent.collapsible()).toBe(true)

      hostComponent.collapsible = 'false' as any
      fixture.detectChanges()
      expect(panelComponent.collapsible()).toBe(false)

      hostComponent.resizable = '' as any
      fixture.detectChanges()
      expect(panelComponent.resizable()).toBe(true)

      hostComponent.resizable = 'false' as any
      fixture.detectChanges()
      expect(panelComponent.resizable()).toBe(false)
    })
  })

  describe('CSS Classes', () => {
    it('should apply default CSS classes', () => {
      expect(panelElement.classList).toContain('relative')
      expect(panelElement.classList).toContain('overflow-hidden')
      expect(panelElement.classList).toContain('shrink-0')
      expect(panelElement.classList).toContain('h-full')
    })

    it('should apply custom CSS classes', () => {
      hostComponent.customClass = 'custom-panel-class'
      fixture.detectChanges()

      expect(panelElement.classList).toContain('custom-panel-class')
    })

    it('should merge custom classes with default classes', () => {
      hostComponent.customClass = 'bg-red-500 p-4'
      fixture.detectChanges()

      expect(panelElement.classList).toContain('relative')
      expect(panelElement.classList).toContain('shrink-0')
      expect(panelElement.classList).toContain('bg-red-500')
      expect(panelElement.classList).toContain('p-4')
    })
  })

  describe('Collapsed State', () => {
    it('should detect collapsed state when width is 0', () => {
      panelElement.style.width = '0%'
      panelElement.style.height = '100%'
      fixture.detectChanges()

      expect(panelElement.getAttribute('data-collapsed')).toBe('true')
    })

    it('should detect collapsed state when height is 0', () => {
      panelElement.style.width = '100%'
      panelElement.style.height = '0%'
      fixture.detectChanges()

      expect(panelElement.getAttribute('data-collapsed')).toBe('true')
    })

    it('should set data-collapsed attribute when width is 0', () => {
      panelElement.style.width = '0px'
      fixture.detectChanges()

      expect(panelElement.getAttribute('data-collapsed')).toBe('true')
    })

    it('should set data-collapsed attribute when height is 0', () => {
      panelElement.style.height = '0px'
      fixture.detectChanges()

      expect(panelElement.getAttribute('data-collapsed')).toBe('true')
    })

    it('should apply collapsed variant classes when collapsed', () => {
      panelElement.style.width = '0%'
      fixture.detectChanges()

      expect(panelElement.classList).toContain('hidden')
    })
  })

  describe('ElementRef', () => {
    it('should expose elementRef', () => {
      expect(panelComponent.elementRef).toBeDefined()
      expect(panelComponent.elementRef.nativeElement).toBe(panelElement)
    })
  })

  describe('Host Bindings', () => {
    it('should bind classes to host element', () => {
      expect(panelElement.getAttribute('class')).toContain('shrink-0')
    })

    it('should bind data-collapsed attribute to host element', () => {
      panelElement.style.width = '0%'
      fixture.detectChanges()

      expect(panelElement.getAttribute('data-collapsed')).toBe('true')
    })
  })

  describe('Content Projection', () => {
    it('should project content correctly', () => {
      const projectedContent = panelElement.querySelector('div')
      expect(projectedContent).toBeTruthy()
      expect(projectedContent?.textContent?.trim()).toBe('Panel Content')
    })

    it('should handle complex projected content', () => {
      const complexHostComponent = TestBed.createComponent(ComplexContentHostComponent)
      complexHostComponent.detectChanges()

      const complexPanelElement = complexHostComponent.debugElement.query(
        By.directive(UiResizablePanel),
      ).nativeElement

      expect(complexPanelElement.querySelector('h2')).toBeTruthy()
      expect(complexPanelElement.querySelector('p')).toBeTruthy()
      expect(complexPanelElement.querySelector('button')).toBeTruthy()
    })
  })

  describe('Default Values', () => {
    let defaultComponent: UiResizablePanel

    beforeEach(() => {
      const defaultFixture = TestBed.createComponent(UiResizablePanel)
      defaultComponent = defaultFixture.componentInstance
      defaultFixture.detectChanges()
    })

    it('should have correct default values', () => {
      expect(defaultComponent.defaultSize()).toBeUndefined()
      expect(defaultComponent.min()).toBe(0)
      expect(defaultComponent.max()).toBe(100)
      expect(defaultComponent.collapsible()).toBe(false)
      expect(defaultComponent.resizable()).toBe(true)
      expect(defaultComponent.class()).toBe('')
    })
  })
})

@Component({
  selector: 'test-complex-content-host',
  imports: [UiResizablePanel],
  template: `
    <ui-resizable-panel>
      <h2>Panel Title</h2>
      <p>Panel description with some text content.</p>
      <button type="button">Action Button</button>
    </ui-resizable-panel>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class ComplexContentHostComponent {}
