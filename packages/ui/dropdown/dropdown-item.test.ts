import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { fakeAsync }               from '@angular/core/testing'
import { flush }                   from '@angular/core/testing'
import { EVENT_MANAGER_PLUGINS }   from '@angular/platform-browser'
import { UiEventManagerPlugin }    from '@newt-js/ui/core'
// --------------------------------------------------------
import { UiDropdownMenuItem }      from './dropdown-item'
import { UiDropdownService }       from './dropdown.service'

@Component({
  imports: [UiDropdownMenuItem],
  template: `
    <ui-dropdown-menu-item
      [variant]="variant"
      [inset]="inset"
      [disabled]="disabled"
    >
      {{ text }}
    </ui-dropdown-menu-item>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestComponent {
  variant: 'default' | 'destructive' = 'default'
  inset = false
  disabled = false
  text = 'Test Item'
}

@Component({
  imports: [UiDropdownMenuItem],
  template: `
    <button type="button" ui-dropdown-menu-item variant="destructive" inset disabled>Delete project</button>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class AttributeSelectorTestComponent {}

describe('UiDropdownMenuItem', () => {
  let component: TestComponent
  let fixture: ComponentFixture<TestComponent>
  let dropdownService: jest.Mocked<UiDropdownService>

  beforeEach(async () => {
    const mockDropdownService = {
      close: jest.fn(),
      closeAndFocusTrigger: jest.fn(),
      isOpen: jest.fn().mockReturnValue(false),
      toggle: jest.fn(),
    } as unknown as jest.Mocked<UiDropdownService>

    await TestBed.configureTestingModule({
      imports: [TestComponent],
      providers: [
        {
          provide: UiDropdownService,
          useValue: mockDropdownService,
        },
        {
          provide: EVENT_MANAGER_PLUGINS,
          useClass: UiEventManagerPlugin,
          multi: true,
        },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(TestComponent)
    component = fixture.componentInstance
    dropdownService = TestBed.inject(UiDropdownService) as jest.Mocked<UiDropdownService>
    fixture.detectChanges()

    jest.clearAllMocks()
  })

  describe('Rendering', () => {
    it('sets menuitem role and tabindex', () => {
      const itemElement = fixture.nativeElement.querySelector('ui-dropdown-menu-item')

      expect(itemElement).toBeTruthy()
      expect(itemElement).toHaveAttribute('role', 'menuitem')
      expect(itemElement).toHaveAttribute('tabindex', '-1')
      expect(itemElement).toHaveAttribute('data-slot', 'dropdown-menu-item')
    })

    it('displays text content', () => {
      const itemElement = fixture.nativeElement.querySelector('ui-dropdown-menu-item')

      expect(itemElement.textContent).toContain('Test Item')
    })
  })

  describe('Disabled state', () => {
    it('sets data-disabled and aria-disabled when disabled', () => {
      component.disabled = true
      fixture.detectChanges()

      const itemElement = fixture.nativeElement.querySelector('ui-dropdown-menu-item')
      expect(itemElement).toHaveAttribute('data-disabled')
      expect(itemElement).toHaveAttribute('aria-disabled', 'true')
    })

    it('does not set data-disabled when enabled', () => {
      const itemElement = fixture.nativeElement.querySelector('ui-dropdown-menu-item')
      expect(itemElement).not.toHaveAttribute('data-disabled')
      expect(itemElement).toHaveAttribute('aria-disabled', 'false')
    })
  })

  describe('Variant attribute', () => {
    it('sets data-variant to default', () => {
      component.variant = 'default'
      fixture.detectChanges()

      const itemElement = fixture.nativeElement.querySelector('ui-dropdown-menu-item')
      expect(itemElement).toHaveAttribute('data-variant', 'default')
    })

    it('sets data-variant to destructive', () => {
      component.variant = 'destructive'
      fixture.detectChanges()

      const itemElement = fixture.nativeElement.querySelector('ui-dropdown-menu-item')
      expect(itemElement).toHaveAttribute('data-variant', 'destructive')
    })
  })

  describe('Inset attribute', () => {
    it('sets data-inset when inset is true', () => {
      component.inset = true
      fixture.detectChanges()

      const itemElement = fixture.nativeElement.querySelector('ui-dropdown-menu-item')
      expect(itemElement).toHaveAttribute('data-inset')
    })

    it('does not set data-inset when inset is false', () => {
      const itemElement = fixture.nativeElement.querySelector('ui-dropdown-menu-item')
      expect(itemElement).not.toHaveAttribute('data-inset')
    })
  })

  describe('Click handling', () => {
    it('calls dropdownService.closeAndFocusTrigger() on click when enabled', fakeAsync(() => {
      const itemDebugElement = fixture.debugElement.children[0]
      const itemComponent = itemDebugElement.componentInstance as UiDropdownMenuItem
      itemComponent.onClick()
      flush()

      expect(dropdownService.closeAndFocusTrigger).toHaveBeenCalled()
    }))

    it('does not call dropdownService.closeAndFocusTrigger() on click when disabled', () => {
      component.disabled = true
      fixture.detectChanges()

      const itemDebugElement = fixture.debugElement.children[0]
      const itemComponent = itemDebugElement.componentInstance as UiDropdownMenuItem
      itemComponent.onClick()

      expect(dropdownService.closeAndFocusTrigger).not.toHaveBeenCalled()
    })
  })

  describe('Styling classes', () => {
    it('applies destructive variant classes', () => {
      component.variant = 'destructive'
      fixture.detectChanges()

      const itemElement = fixture.nativeElement.querySelector('ui-dropdown-menu-item')
      expect(Array.from(itemElement.classList as DOMTokenList).some(c => c.includes('destruct'))).toBe(true)
    })

    it('applies inset padding classes when inset is true', () => {
      component.inset = true
      fixture.detectChanges()

      const itemElement = fixture.nativeElement.querySelector('ui-dropdown-menu-item')
      expect(
        Array.from(itemElement.classList as DOMTokenList).some(c => c.startsWith('ps-') || c.includes('inset')),
      ).toBe(true)
    })
  })
})

describe('UiDropdownMenuItem standalone', () => {
  let component: UiDropdownMenuItem
  let fixture: ComponentFixture<UiDropdownMenuItem>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiDropdownMenuItem],
    }).compileComponents()

    fixture = TestBed.createComponent(UiDropdownMenuItem)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('initializes component successfully', () => {
    expect(component).toBeTruthy()
  })

  it('applies custom class input', () => {
    fixture.componentRef.setInput('class', 'custom-class')
    fixture.detectChanges()

    const element = fixture.nativeElement
    expect(element).toHaveClass('custom-class')
  })
})

describe('UiDropdownMenuItem attribute selector', () => {
  let fixture: ComponentFixture<AttributeSelectorTestComponent>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AttributeSelectorTestComponent],
    }).compileComponents()

    fixture = TestBed.createComponent(AttributeSelectorTestComponent)
    fixture.detectChanges()
  })

  it('sets the state attributes on attribute selector hosts', () => {
    const itemElement = fixture.nativeElement.querySelector('[ui-dropdown-menu-item]')

    expect(itemElement).toHaveAttribute('role', 'menuitem')
    expect(itemElement).toHaveAttribute('tabindex', '-1')
    expect(itemElement).toHaveAttribute('data-slot', 'dropdown-menu-item')
    expect(itemElement).toHaveAttribute('data-variant', 'destructive')
    expect(itemElement).toHaveAttribute('data-inset')
    expect(itemElement).toHaveAttribute('data-disabled')
    expect(itemElement).toHaveAttribute('aria-disabled', 'true')
  })
})
