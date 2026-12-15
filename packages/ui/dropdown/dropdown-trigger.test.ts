import { OverlayModule }           from '@angular/cdk/overlay'
import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { ElementRef }              from '@angular/core'
import { TemplateRef }             from '@angular/core'
import { ViewContainerRef }        from '@angular/core'
import { viewChild }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { EVENT_MANAGER_PLUGINS }   from '@angular/platform-browser'
import { UiEventManagerPlugin }    from '@newt-js/ui/core'
// --------------------------------------------------------
import { UiDropdownMenuContent }   from './dropdown-menu-content'
import { UiDropdown }              from './dropdown-trigger'
import { UiDropdownService }       from './dropdown.service'

@Component({
  imports: [UiDropdown, UiDropdownMenuContent],
  template: `
    <button
      type="button"
      ui-dropdown
      [dropdownMenu]="menuContent"
      [trigger]="triggerMode"
      [disabled]="disabled"
      aria-label="Open menu"
      data-testid="dropdown-trigger"
    >
      Menu
    </button>

    <ui-dropdown-menu-content #menuContent>
      <div>Menu Item 1</div>
      <div>Menu Item 2</div>
    </ui-dropdown-menu-content>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestComponent {
  triggerMode: 'click' | 'hover' = 'click'
  disabled = false
  readonly menuContent = viewChild.required<UiDropdownMenuContent>('menuContent')
}

describe('UiDropdown', () => {
  let component: TestComponent
  let fixture: ComponentFixture<TestComponent>
  let dropdownService: jest.Mocked<UiDropdownService>
  let mockIsOpenFn: jest.Mock

  beforeEach(async () => {
    jest.clearAllMocks()

    mockIsOpenFn = jest.fn().mockReturnValue(false)

    const mockDropdownService = {
      isOpen: mockIsOpenFn,
      toggle: jest.fn(),
      close: jest.fn(),
    } as unknown as jest.Mocked<UiDropdownService>

    await TestBed.configureTestingModule({
      imports: [TestComponent],
      providers: [
        {
          provide: EVENT_MANAGER_PLUGINS,
          useClass: UiEventManagerPlugin,
          multi: true,
        },
        {
          provide: UiDropdownService,
          useValue: mockDropdownService,
        },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(TestComponent)
    component = fixture.componentInstance
    dropdownService = TestBed.inject(UiDropdownService) as jest.Mocked<UiDropdownService>
    fixture.detectChanges()
  })

  describe('Accessibility attributes', () => {
    it('sets tabindex role aria-haspopup and aria-expanded', () => {
      const triggerElement = fixture.nativeElement.querySelector('button')

      expect(triggerElement).toHaveAttribute('tabindex', '0')
      expect(triggerElement).toHaveAttribute('role', 'button')
      expect(triggerElement).toHaveAttribute('aria-haspopup', 'menu')
      expect(triggerElement).toHaveAttribute('aria-expanded', 'false')
    })

    it('reflects disabled state in aria-disabled', () => {
      expect(component.disabled).toBe(false)

      component.disabled = true
      fixture.detectChanges()

      const triggerElement = fixture.nativeElement.querySelector('button')
      expect(triggerElement).toHaveAttribute('aria-disabled', 'true')
    })

    it('disables the native button when [disabled] is bound', () => {
      const triggerElement = fixture.nativeElement.querySelector('button') as HTMLButtonElement
      expect(triggerElement.disabled).toBe(false)

      component.disabled = true
      fixture.detectChanges()

      expect(triggerElement.disabled).toBe(true)
    })

    it('uses aria-label from host attribute', () => {
      const triggerElement = fixture.nativeElement.querySelector('button')

      expect(triggerElement).toHaveAttribute('aria-label', 'Open menu')
    })
  })

  describe('Click trigger mode', () => {
    it('calls toggle on click event', () => {
      const triggerElement = fixture.nativeElement.querySelector('button')
      triggerElement.click()

      expect(dropdownService.toggle).toHaveBeenCalled()
    })

    it('ignores clicks when disabled', () => {
      component.disabled = true
      fixture.detectChanges()

      const triggerElement = fixture.nativeElement.querySelector('button')
      triggerElement.click()

      expect(dropdownService.toggle).not.toHaveBeenCalled()
    })
  })

  describe('Hover trigger mode', () => {
    beforeEach(() => {
      component.triggerMode = 'hover'
      fixture.detectChanges()
    })

    it('calls openDropdown on mouseenter event', () => {
      mockIsOpenFn.mockReturnValue(false)
      const triggerElement = fixture.nativeElement.querySelector('button')
      triggerElement.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))

      expect(dropdownService.toggle).toHaveBeenCalled()
    })

    it('does not call openDropdown on mouseenter when already open', () => {
      mockIsOpenFn.mockReturnValue(true)
      const triggerElement = fixture.nativeElement.querySelector('button')
      triggerElement.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))

      expect(dropdownService.toggle).not.toHaveBeenCalled()
    })

    it('calls closeDropdown on mouseleave event', () => {
      const triggerElement = fixture.nativeElement.querySelector('button')
      triggerElement.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }))

      expect(dropdownService.close).toHaveBeenCalled()
    })

    it('ignores hover events when disabled', () => {
      component.disabled = true
      fixture.detectChanges()

      const triggerElement = fixture.nativeElement.querySelector('button')
      triggerElement.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }))

      expect(dropdownService.toggle).not.toHaveBeenCalled()
    })
  })

  describe('Keyboard navigation', () => {
    it('opens dropdown on Enter keydown', () => {
      mockIsOpenFn.mockReturnValue(false)
      const triggerElement = fixture.nativeElement.querySelector('button')
      triggerElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))

      expect(dropdownService.toggle).toHaveBeenCalled()
    })

    it('opens dropdown on Space keydown', () => {
      mockIsOpenFn.mockReturnValue(false)
      const triggerElement = fixture.nativeElement.querySelector('button')
      triggerElement.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))

      expect(dropdownService.toggle).toHaveBeenCalled()
    })

    it('opens dropdown on ArrowDown keydown', () => {
      mockIsOpenFn.mockReturnValue(false)
      const triggerElement = fixture.nativeElement.querySelector('button')
      triggerElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))

      expect(dropdownService.toggle).toHaveBeenCalled()
    })

    it('ignores keyboard events when disabled', () => {
      component.disabled = true
      fixture.detectChanges()

      const triggerElement = fixture.nativeElement.querySelector('button')
      triggerElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))

      expect(dropdownService.toggle).not.toHaveBeenCalled()
    })

    it('toggles dropdown on Enter when already open', () => {
      mockIsOpenFn.mockReturnValue(true)
      const triggerElement = fixture.nativeElement.querySelector('button')
      triggerElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))

      expect(dropdownService.toggle).toHaveBeenCalled()
    })

    it('toggles dropdown on Space when already open', () => {
      mockIsOpenFn.mockReturnValue(true)
      const triggerElement = fixture.nativeElement.querySelector('button')
      triggerElement.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))

      expect(dropdownService.toggle).toHaveBeenCalled()
    })
  })

  describe('Service integration', () => {
    it('passes correct parameters to toggle method', () => {
      mockIsOpenFn.mockReturnValue(false)
      const triggerElement = fixture.nativeElement.querySelector('button')
      triggerElement.click()

      expect(dropdownService.toggle).toHaveBeenCalledWith(
        expect.any(ElementRef),
        expect.any(TemplateRef),
        expect.anything(),
        { side: 'bottom', align: 'start', sideOffset: 4 },
      )
      expect(dropdownService.toggle.mock.calls[0]![2]).toBeInstanceOf(ViewContainerRef)
    })
  })

  describe('Directive export', () => {
    it('exports as uiDropdown', () => {
      const directiveElement = fixture.debugElement.children[0]
      const directiveInstance = directiveElement.injector.get(UiDropdown)

      expect(directiveInstance).toBeTruthy()
      expect(directiveInstance).toBeInstanceOf(UiDropdown)
    })
  })

  describe('Input bindings', () => {
    it('receives dropdownMenu input correctly', () => {
      const directiveElement = fixture.debugElement.children[0]
      const directiveInstance = directiveElement.injector.get(UiDropdown)

      expect(directiveInstance.dropdownMenu()).toBeTruthy()
    })

    it('accepts click and hover trigger modes', () => {
      const directiveElement = fixture.debugElement.children[0]
      const directiveInstance = directiveElement.injector.get(UiDropdown)

      component.triggerMode = 'click'
      fixture.detectChanges()
      expect(directiveInstance.trigger()).toBe('click')

      component.triggerMode = 'hover'
      fixture.detectChanges()
      expect(directiveInstance.trigger()).toBe('hover')
    })

    it('accepts boolean for disabled state', () => {
      const directiveElement = fixture.debugElement.children[0]
      const directiveInstance = directiveElement.injector.get(UiDropdown)

      component.disabled = false
      fixture.detectChanges()
      expect(directiveInstance.disabled()).toBe(false)

      component.disabled = true
      fixture.detectChanges()
      expect(directiveInstance.disabled()).toBe(true)
    })
  })
})

@Component({
  imports: [UiDropdown, UiDropdownMenuContent],
  template: `
    <button
      type="button"
      ui-dropdown
      [dropdownMenu]="menuContent1"
      aria-label="First menu"
      data-testid="dropdown-trigger-1"
    >
      Menu 1
    </button>

    <ui-dropdown-menu-content #menuContent1>
      <div>Menu Item 1</div>
    </ui-dropdown-menu-content>

    <button
      type="button"
      ui-dropdown
      [dropdownMenu]="menuContent2"
      aria-label="Second menu"
      data-testid="dropdown-trigger-2"
    >
      Menu 2
    </button>

    <ui-dropdown-menu-content #menuContent2>
      <div>Menu Item 2</div>
    </ui-dropdown-menu-content>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class MultipleDropdownsTestComponent {
  readonly menuContent1 = viewChild.required<UiDropdownMenuContent>('menuContent1')
  readonly menuContent2 = viewChild.required<UiDropdownMenuContent>('menuContent2')
}

describe('UiDropdown - Multiple dropdowns', () => {
  let fixture: ComponentFixture<MultipleDropdownsTestComponent>
  let dropdownService: UiDropdownService

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MultipleDropdownsTestComponent, OverlayModule],
      providers: [
        {
          provide: EVENT_MANAGER_PLUGINS,
          useClass: UiEventManagerPlugin,
          multi: true,
        },
        UiDropdownService,
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(MultipleDropdownsTestComponent)
    dropdownService = TestBed.inject(UiDropdownService)
    fixture.detectChanges()
  })

  it('only sets aria-expanded true on the trigger that opened the dropdown', () => {
    const trigger1 = fixture.nativeElement.querySelector('[data-testid="dropdown-trigger-1"]')
    const trigger2 = fixture.nativeElement.querySelector('[data-testid="dropdown-trigger-2"]')

    expect(trigger1).toHaveAttribute('aria-expanded', 'false')
    expect(trigger2).toHaveAttribute('aria-expanded', 'false')

    trigger1.click()
    fixture.detectChanges()

    expect(trigger1).toHaveAttribute('aria-expanded', 'true')
    expect(trigger2).toHaveAttribute('aria-expanded', 'false')

    trigger2.click()
    fixture.detectChanges()

    expect(trigger1).toHaveAttribute('aria-expanded', 'false')
    expect(trigger2).toHaveAttribute('aria-expanded', 'true')
  })

  it('resets aria-expanded on all triggers when dropdown closes', () => {
    const trigger1 = fixture.nativeElement.querySelector('[data-testid="dropdown-trigger-1"]')
    const trigger2 = fixture.nativeElement.querySelector('[data-testid="dropdown-trigger-2"]')

    trigger1.click()
    fixture.detectChanges()

    expect(trigger1).toHaveAttribute('aria-expanded', 'true')
    expect(trigger2).toHaveAttribute('aria-expanded', 'false')

    dropdownService.close()
    fixture.detectChanges()

    expect(trigger1).toHaveAttribute('aria-expanded', 'false')
    expect(trigger2).toHaveAttribute('aria-expanded', 'false')
  })
})
