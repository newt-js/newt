import { ChangeDetectionStrategy }    from '@angular/core'
import { Component }                  from '@angular/core'
import type { ComponentFixture }      from '@angular/core/testing'
import { TestBed }                    from '@angular/core/testing'
import { fakeAsync }                  from '@angular/core/testing'
import { flush }                      from '@angular/core/testing'
import { EVENT_MANAGER_PLUGINS }      from '@angular/platform-browser'
import { UiEventManagerPlugin }       from '@newt-js/ui/core'
// --------------------------------------------------------
import { UiDropdownMenuCheckboxItem } from './dropdown-primitives'
import { UiDropdownMenuGroup }        from './dropdown-primitives'
import { UiDropdownMenuRadioGroup }   from './dropdown-primitives'
import { UiDropdownMenuRadioItem }    from './dropdown-primitives'
import { UiDropdownMenuSeparator }    from './dropdown-primitives'
import { UiDropdownMenuShortcut }     from './dropdown-primitives'
import { UiDropdownService }          from './dropdown.service'

@Component({
  imports: [
    UiDropdownMenuCheckboxItem,
    UiDropdownMenuGroup,
    UiDropdownMenuRadioGroup,
    UiDropdownMenuRadioItem,
    UiDropdownMenuSeparator,
    UiDropdownMenuShortcut,
  ],
  template: `
    <div ui-dropdown-menu-group>
      <ui-dropdown-menu-checkbox-item [(checked)]="statusBar">Status Bar</ui-dropdown-menu-checkbox-item>
      <ui-dropdown-menu-radio-group [(value)]="panelPosition">
        <ui-dropdown-menu-radio-item value="top">Top</ui-dropdown-menu-radio-item>
        <ui-dropdown-menu-radio-item value="bottom">Bottom</ui-dropdown-menu-radio-item>
      </ui-dropdown-menu-radio-group>
      <ui-dropdown-menu-separator />
      <ui-dropdown-menu-shortcut>⌘S</ui-dropdown-menu-shortcut>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class DropdownPrimitivesHostComponent {
  statusBar = true
  panelPosition = 'bottom'
}

describe('Dropdown menu primitives', () => {
  let fixture: ComponentFixture<DropdownPrimitivesHostComponent>
  let component: DropdownPrimitivesHostComponent

  beforeEach(async () => {
    const mockDropdownService = {
      closeAndFocusTrigger: jest.fn(),
    } as unknown as jest.Mocked<UiDropdownService>

    await TestBed.configureTestingModule({
      imports: [DropdownPrimitivesHostComponent],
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

    fixture = TestBed.createComponent(DropdownPrimitivesHostComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('sets the static roles and data slots', () => {
    const group = fixture.nativeElement.querySelector('[ui-dropdown-menu-group]')
    const separator = fixture.nativeElement.querySelector('ui-dropdown-menu-separator')
    const shortcut = fixture.nativeElement.querySelector('ui-dropdown-menu-shortcut')

    expect(group).toHaveAttribute('role', 'group')
    expect(group).toHaveAttribute('data-slot', 'dropdown-menu-group')
    expect(separator).toHaveAttribute('role', 'separator')
    expect(separator).toHaveAttribute('data-slot', 'dropdown-menu-separator')
    expect(shortcut).toHaveAttribute('aria-hidden', 'true')
    expect(shortcut).toHaveAttribute('data-slot', 'dropdown-menu-shortcut')
  })

  it('toggles checkbox items with menuitemcheckbox semantics', fakeAsync(() => {
    const checkboxItem = fixture.nativeElement.querySelector('ui-dropdown-menu-checkbox-item')

    expect(checkboxItem).toHaveAttribute('role', 'menuitemcheckbox')
    expect(checkboxItem).toHaveAttribute('aria-checked', 'true')

    checkboxItem.click()
    flush()
    fixture.detectChanges()

    expect(component.statusBar).toBe(false)
    expect(checkboxItem).toHaveAttribute('aria-checked', 'false')
  }))

  it('draws the check of a checked radio item the way a checkbox item does, with room for it at the end', () => {
    const radioItems = fixture.nativeElement.querySelectorAll('ui-dropdown-menu-radio-item')
    const checked = radioItems[1]

    expect(checked.querySelector('svg path')).not.toBeNull()
    expect(checked.querySelector('.cn-dropdown-menu-radio-dot')).toBeNull()
    expect(radioItems[0].querySelector('svg')).toBeNull()
    expect(checked).toHaveClass('pe-8')
    expect(fixture.nativeElement.querySelector('ui-dropdown-menu-checkbox-item')).toHaveClass('pe-8')
  })

  it('selects radio items with menuitemradio semantics', fakeAsync(() => {
    const radioItems = fixture.nativeElement.querySelectorAll('ui-dropdown-menu-radio-item')

    expect(radioItems[0]).toHaveAttribute('role', 'menuitemradio')
    expect(radioItems[0]).toHaveAttribute('aria-checked', 'false')
    expect(radioItems[1]).toHaveAttribute('aria-checked', 'true')

    radioItems[0].click()
    flush()
    fixture.detectChanges()

    expect(component.panelPosition).toBe('top')
    expect(radioItems[0]).toHaveAttribute('aria-checked', 'true')
    expect(radioItems[1]).toHaveAttribute('aria-checked', 'false')
  }))
})
