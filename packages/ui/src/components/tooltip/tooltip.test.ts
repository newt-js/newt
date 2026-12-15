import { OverlayContainer }        from '@angular/cdk/overlay'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { ElementRef }         from '@angular/core'
import { viewChild }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { fakeAsync }               from '@angular/core/testing'
import { tick }                    from '@angular/core/testing'
// --------------------------------------------------------
import type { UiTooltip }          from './tooltip'
import { UiTooltipImports }        from './tooltip.imports'

@Component({
  imports: [UiTooltipImports],
  template: `
    <div #hoverTooltip uiTooltip="Test Hover" #hoverDir="uiTooltip"></div>
    <div #clickTooltip uiTooltip="Test Click" trigger="click" #clickDir="uiTooltip"></div>

    <div #topTooltip uiTooltip="Test Click" #topDir="uiTooltip"></div>
    <div #bottomTooltip uiTooltip="Test Click" position="bottom" #bottomDir="uiTooltip"></div>
    <div #leftTooltip uiTooltip="Test Click" position="left" #leftDir="uiTooltip"></div>
    <div #rightTooltip uiTooltip="Test Click" position="right" #rightDir="uiTooltip"></div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostComponent {
  readonly hoverTooltip = viewChild.required<ElementRef>('hoverTooltip')
  readonly hoverTooltipDirective = viewChild.required<UiTooltip>('hoverDir')

  readonly clickTooltip = viewChild.required<ElementRef>('clickTooltip')
  readonly clickTooltipDirective = viewChild.required<UiTooltip>('clickDir')

  readonly topTooltip = viewChild.required<ElementRef>('topTooltip')
  readonly bottomTooltip = viewChild.required<ElementRef>('bottomTooltip')
  readonly leftTooltip = viewChild.required<ElementRef>('leftTooltip')
  readonly rightTooltip = viewChild.required<ElementRef>('rightTooltip')

  readonly topTooltipDirective = viewChild.required<UiTooltip>('topDir')
  readonly bottomTooltipDirective = viewChild.required<UiTooltip>('bottomDir')
  readonly leftTooltipDirective = viewChild.required<UiTooltip>('leftDir')
  readonly rightTooltipDirective = viewChild.required<UiTooltip>('rightDir')
}

describe('UiTooltip', () => {
  let fixture: ComponentFixture<TestHostComponent>
  let component: TestHostComponent
  let overlayContainer: OverlayContainer
  let overlayContainerElement: HTMLElement

  beforeEach(async () => {
    fixture = TestBed.createComponent(TestHostComponent)
    component = fixture.componentInstance
    fixture.detectChanges()

    overlayContainer = TestBed.inject(OverlayContainer)
    overlayContainerElement = overlayContainer.getContainerElement()
  })

  afterEach(() => {
    overlayContainer.ngOnDestroy()
  })

  function waitingForTooltipToggling(): void {
    fixture.detectChanges()
    tick(500)
    fixture.detectChanges()
  }

  describe('visibility', () => {
    it('should show and hide the tooltip on hover', fakeAsync(() => {
      const tooltipTitle = 'Test Hover'
      const triggerElement = component.hoverTooltip().nativeElement

      triggerElement.dispatchEvent(new MouseEvent('mouseenter'))
      waitingForTooltipToggling()
      expect(overlayContainerElement.textContent).toContain(tooltipTitle)

      triggerElement.dispatchEvent(new MouseEvent('mouseleave'))
      waitingForTooltipToggling()

      expect(overlayContainerElement.textContent).not.toContain(tooltipTitle)
    }))

    it('should show and hide the tooltip on keyboard focus', fakeAsync(() => {
      const tooltipTitle = 'Test Hover'
      const triggerElement = component.hoverTooltip().nativeElement

      triggerElement.dispatchEvent(new KeyboardEvent('focus'))
      waitingForTooltipToggling()
      expect(overlayContainerElement.textContent).toContain(tooltipTitle)

      triggerElement.dispatchEvent(new KeyboardEvent('blur'))
      waitingForTooltipToggling()

      expect(overlayContainerElement.textContent).not.toContain(tooltipTitle)
    }))

    it('should show and hide the tooltip on click', fakeAsync(() => {
      const tooltipTitle = 'Test Click'
      const triggerElement = component.clickTooltip().nativeElement

      triggerElement.dispatchEvent(new MouseEvent('click'))
      waitingForTooltipToggling()
      expect(overlayContainerElement.textContent).toContain(tooltipTitle)

      document.body.click()
      waitingForTooltipToggling()

      expect(overlayContainerElement.textContent).not.toContain(tooltipTitle)
    }))
  })

  describe('position', () => {
    it('should show the tooltip on top', fakeAsync(() => {
      const triggerElement = component.topTooltip().nativeElement

      triggerElement.dispatchEvent(new MouseEvent('mouseenter'))
      waitingForTooltipToggling()

      const tooltipElement = overlayContainerElement.querySelector('[data-side]') as HTMLElement
      expect(tooltipElement).toBeTruthy()
      expect(tooltipElement?.dataset['side']).toBe('top')
    }))

    it('should show the tooltip on bottom', fakeAsync(() => {
      const triggerElement = component.bottomTooltip().nativeElement

      triggerElement.dispatchEvent(new MouseEvent('mouseenter'))
      waitingForTooltipToggling()

      const tooltipElement = overlayContainerElement.querySelector('[data-side]') as HTMLElement
      expect(tooltipElement).toBeTruthy()
      expect(tooltipElement?.dataset['side']).toBe('bottom')
    }))

    it('should show the tooltip on left', fakeAsync(() => {
      const triggerElement = component.leftTooltip().nativeElement

      triggerElement.dispatchEvent(new MouseEvent('mouseenter'))
      waitingForTooltipToggling()

      const tooltipElement = overlayContainerElement.querySelector('[data-side]') as HTMLElement
      expect(tooltipElement).toBeTruthy()
      expect(tooltipElement?.dataset['side']).toBe('left')
    }))

    it('should show the tooltip on right', fakeAsync(() => {
      const triggerElement = component.rightTooltip().nativeElement

      triggerElement.dispatchEvent(new MouseEvent('mouseenter'))
      waitingForTooltipToggling()

      const tooltipElement = overlayContainerElement.querySelector('[data-side]') as HTMLElement
      expect(tooltipElement).toBeTruthy()
      expect(tooltipElement?.dataset['side']).toBe('right')
    }))
  })

  describe('events', () => {
    it('should emit show and hide events', fakeAsync(() => {
      const triggerElement = component.hoverTooltip().nativeElement
      const tooltipDirective = component.hoverTooltipDirective()

      const spyOnShow = jest.spyOn(tooltipDirective.show, 'emit')
      const spyOnHide = jest.spyOn(tooltipDirective.hide, 'emit')

      triggerElement.dispatchEvent(new MouseEvent('mouseenter'))
      waitingForTooltipToggling()

      expect(spyOnShow).toHaveBeenCalled()

      triggerElement.dispatchEvent(new MouseEvent('mouseleave'))
      waitingForTooltipToggling()

      expect(spyOnHide).toHaveBeenCalled()
    }))
  })
})
