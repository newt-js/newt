import { PARENT_OR_NEW_MENU_STACK_PROVIDER } from '@angular/cdk/menu'
import { ChangeDetectionStrategy }           from '@angular/core'
import { Component }                         from '@angular/core'
import type { ComponentFixture }             from '@angular/core/testing'
import { TestBed }                           from '@angular/core/testing'
import { By }                                from '@angular/platform-browser'
// --------------------------------------------------------
import { UiNavigationMenuTrigger }           from './navigation-menu-trigger'

@Component({
  imports: [UiNavigationMenuTrigger],
  template: `
    <button
      type="button"
      ui-navigation-menu-trigger
      [navigationMenuTriggerFor]="menuPanel"
      [disabled]="disabled"
      [trigger]="trigger"
      [hoverDelay]="hoverDelay"
    >
      Trigger
    </button>
    <div #menuPanel></div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestComponent {
  disabled = false
  trigger: 'click' | 'hover' = 'click'
  hoverDelay = 100
}

describe('UiNavigationMenuTrigger', () => {
  let component: TestComponent
  let fixture: ComponentFixture<TestComponent>
  let directive: UiNavigationMenuTrigger
  let triggerElement: HTMLElement

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestComponent],
      providers: [PARENT_OR_NEW_MENU_STACK_PROVIDER],
    }).compileComponents()

    fixture = TestBed.createComponent(TestComponent)
    component = fixture.componentInstance

    const directiveDebugElement = fixture.debugElement.query(By.directive(UiNavigationMenuTrigger))
    directive = directiveDebugElement.injector.get(UiNavigationMenuTrigger)
    triggerElement = directiveDebugElement.nativeElement

    fixture.detectChanges()
  })

  it('should create', () => {
    expect(directive).toBeTruthy()
  })

  it('should have correct initial attributes', () => {
    expect(triggerElement.getAttribute('role')).toBe('button')
    expect(triggerElement.getAttribute('aria-haspopup')).toBe('menu')
    expect(triggerElement.style.cursor).toBe('pointer')
  })

  it('should reflect disabled state', () => {
    expect(triggerElement.getAttribute('data-disabled')).toBeNull()

    component.disabled = true
    fixture.detectChanges()

    expect(triggerElement.getAttribute('data-disabled')).toBe('')
  })

  it('disables the native button when [disabled] is bound', () => {
    expect((triggerElement as HTMLButtonElement).disabled).toBe(false)

    component.disabled = true
    fixture.detectChanges()

    expect((triggerElement as HTMLButtonElement).disabled).toBe(true)
  })

  it('should handle click trigger by default', () => {
    expect(directive['trigger']()).toBe('click')
  })

  it('should handle hover trigger', () => {
    component.trigger = 'hover'
    fixture.detectChanges()

    expect(directive['trigger']()).toBe('hover')
  })

  it('should set hover delay', () => {
    component.hoverDelay = 200
    fixture.detectChanges()

    expect(directive['hoverDelay']()).toBe(200)
  })

  it('should open menu on mouseenter when hover trigger is enabled', () => {
    component.trigger = 'hover'
    fixture.detectChanges()

    const cdkTrigger = directive['cdkTrigger']
    jest.spyOn(cdkTrigger, 'open').mockImplementation(() => {
      // Keeps the overlay from opening.
    })

    directive.ngOnInit()

    const mouseEnterEvent = new MouseEvent('mouseenter')
    triggerElement.dispatchEvent(mouseEnterEvent)

    expect(cdkTrigger.open).toHaveBeenCalled()
  })

  it('should not open menu on mouseenter when disabled', () => {
    component.trigger = 'hover'
    component.disabled = true
    fixture.detectChanges()

    const cdkTrigger = directive['cdkTrigger']
    jest.spyOn(cdkTrigger, 'open')

    directive.ngOnInit()

    const mouseEnterEvent = new MouseEvent('mouseenter')
    triggerElement.dispatchEvent(mouseEnterEvent)

    expect(cdkTrigger.open).not.toHaveBeenCalled()
  })

  it('should schedule close on mouseleave when hover trigger is enabled', done => {
    component.trigger = 'hover'
    component.hoverDelay = 50
    fixture.detectChanges()

    const cdkTrigger = directive['cdkTrigger']
    jest.spyOn(cdkTrigger, 'isOpen').mockReturnValue(true)
    jest.spyOn(cdkTrigger, 'close').mockImplementation(() => undefined)

    directive.ngOnInit()

    const mouseLeaveEvent = new MouseEvent('mouseleave', { relatedTarget: null })
    triggerElement.dispatchEvent(mouseLeaveEvent)

    setTimeout(() => {
      expect(cdkTrigger.close).toHaveBeenCalled()
      done()
    }, 60)
  })

  it('should cancel scheduled close on mouseenter', () => {
    component.trigger = 'hover'
    fixture.detectChanges()

    const cdkTrigger = directive['cdkTrigger']
    jest.spyOn(cdkTrigger, 'open').mockImplementation(() => {
      // Keeps the overlay from opening.
    })

    directive.ngOnInit()
    directive['scheduleMenuClose']()

    expect(directive['closeTimeout']).not.toBeNull()

    const mouseEnterEvent = new MouseEvent('mouseenter')
    triggerElement.dispatchEvent(mouseEnterEvent)

    expect(directive['closeTimeout']).toBeNull()
  })

  // Moving from item A to item B, the CDK opens B and closes A itself. A's pending close must not run: the CDK's
  // close() closes every sibling trigger, B included.
  describe('a close that is not needed any more', () => {
    beforeEach(() => jest.useFakeTimers())
    afterEach(() => jest.useRealTimers())

    it('does not call close() (which closes the siblings) once the menu is already closed', () => {
      component.trigger = 'hover'
      fixture.detectChanges()
      const cdkTrigger = directive['cdkTrigger']
      jest.spyOn(cdkTrigger, 'isOpen').mockReturnValue(false)
      const close = jest.spyOn(cdkTrigger, 'close')

      directive['scheduleMenuClose']()
      jest.advanceTimersByTime(150)

      expect(close).not.toHaveBeenCalled()
      expect(directive['closeTimeout']).toBeNull()
    })

    it('drops its pending close when another trigger closed its menu', () => {
      component.trigger = 'hover'
      fixture.detectChanges()
      directive.ngOnInit()
      const cdkTrigger = directive['cdkTrigger']
      const close = jest.spyOn(cdkTrigger, 'close')

      directive['scheduleMenuClose']()
      cdkTrigger.closed.emit()
      jest.advanceTimersByTime(150)

      expect(directive['closeTimeout']).toBeNull()
      expect(close).not.toHaveBeenCalled()
    })
  })

  it('should clean up on destroy', () => {
    component.trigger = 'hover'
    fixture.detectChanges()

    directive.ngOnInit()
    directive['scheduleMenuClose']()

    expect(directive['closeTimeout']).not.toBeNull()
    expect(directive['cleanupFunctions'].length).toBeGreaterThan(0)

    directive.ngOnDestroy()

    expect(directive['closeTimeout']).toBeNull()
    expect(directive['cleanupFunctions'].length).toBe(0)
  })

  it('should hand the template to the CDK trigger when used standalone', () => {
    expect(directive['cdkTrigger'].menuTemplateRef).toBe(directive.navigationMenuTriggerFor())
  })

  it('should stay visually neutral and chevron-free when used standalone', () => {
    expect(triggerElement.querySelector('ng-icon')).toBeNull()
    expect(triggerElement.className).not.toContain('h-9')
  })

  it('should determine if menu should stay open based on related target', () => {
    const mockTriggerElement = document.createElement('div')
    const mockMenuElement = document.createElement('div')
    mockMenuElement.setAttribute('ui-navigation-menu-content', '')
    const mockLink = document.createElement('a')
    mockMenuElement.appendChild(mockLink)
    const outsider = document.createElement('div')

    jest
      .spyOn(directive['elementRef'].nativeElement, 'contains')
      .mockImplementation(element => element === mockTriggerElement)
    // The popup comes from the CDK trigger, not the document, where the shared viewport could be taken for it.
    jest.spyOn(directive['cdkTrigger'], 'getMenu').mockReturnValue({ nativeElement: mockMenuElement } as never)

    expect(directive['shouldKeepMenuOpen'](null)).toBe(false)
    expect(directive['shouldKeepMenuOpen'](mockTriggerElement)).toBe(true)
    expect(directive['shouldKeepMenuOpen'](mockLink)).toBe(true)
    expect(directive['shouldKeepMenuOpen'](outsider)).toBe(false)
  })
})
