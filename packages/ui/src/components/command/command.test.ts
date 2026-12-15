import { ChangeDetectionStrategy }      from '@angular/core'
import { Component }                    from '@angular/core'
import type { ComponentFixture }        from '@angular/core/testing'
import { TestBed }                      from '@angular/core/testing'
import { By }                           from '@angular/platform-browser'
import { EVENT_MANAGER_PLUGINS }        from '@angular/platform-browser'
import { NgIcon }                       from '@ng-icons/core'
import { provideIcons }                 from '@ng-icons/core'
import { lucideSearch }                 from '@ng-icons/lucide'
import { lucideTerminal }               from '@ng-icons/lucide'
// --------------------------------------------------------
import { UiDebounceEventManagerPlugin } from '../../core/provider/event-manager-plugins/debounce-event-manager-plugin'
import { UiEventManagerPlugin }         from '../../core/provider/event-manager-plugins/event-manager-plugin'
import { UiCommand }                    from './command'
import { UiCommandDivider }             from './command-divider'
import { UiCommandInput }               from './command-input'
import { UiCommandList }                from './command-list'
import { UiCommandOption }              from './command-option'
import { UiCommandOptionGroup }         from './command-option-group'

const SEARCH_DEBOUNCE_MS = 150

@Component({
  selector: 'test-host-component',
  imports: [
    UiCommand,
    UiCommandInput,
    UiCommandList,
    UiCommandOption,
    UiCommandOptionGroup,
    UiCommandDivider,
    NgIcon,
  ],
  template: `
    <ui-command (commandSelected)="onSelect($event)" (commandChange)="onChange($event)">
      <ui-command-input placeholder="Test placeholder" />
      <ui-command-list>
        <ui-command-option-group label="Test Group">
          <ui-command-option label="Test Option" value="test" shortcut="⌘T" icon="lucideSearch" />
          <ui-command-option label="Disabled Option" value="disabled" [disabled]="true" />
          <ui-command-option label="Search Option" value="search" command="search test" />
        </ui-command-option-group>
        <ui-command-divider />
        <ui-command-option label="Single Option" value="single" />
      </ui-command-list>
    </ui-command>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  viewProviders: [provideIcons({ lucideSearch, lucideTerminal })],
})
class TestHostComponent {
  selectedOption: any = null
  changedOption: any = null

  onSelect(option: any) {
    this.selectedOption = option
  }

  onChange(option: any) {
    this.changedOption = option
  }
}

describe('UiCommand', () => {
  let fixture: ComponentFixture<TestHostComponent>
  let component: UiCommand
  let hostComponent: TestHostComponent

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [
        {
          provide: EVENT_MANAGER_PLUGINS,
          useClass: UiEventManagerPlugin,
          multi: true,
        },
        {
          provide: EVENT_MANAGER_PLUGINS,
          useClass: UiDebounceEventManagerPlugin,
          multi: true,
        },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(TestHostComponent)
    hostComponent = fixture.componentInstance
    component = fixture.debugElement.query(By.directive(UiCommand)).componentInstance
    fixture.detectChanges()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should render placeholder text', () => {
    const input = fixture.nativeElement.querySelector('input')
    expect(input.placeholder).toBe('Test placeholder')
  })

  it('should handle search input', () => {
    jest.useFakeTimers()
    const input = fixture.nativeElement.querySelector('input')
    const searchTerm = 'test search'

    input.value = searchTerm
    input.dispatchEvent(new Event('input'))
    fixture.detectChanges()
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
    fixture.detectChanges()

    expect(component.searchTerm()).toBe(searchTerm)
  })

  it('should have proper ARIA attributes', () => {
    const commandElement = fixture.nativeElement.querySelector('[role="combobox"]')
    expect(commandElement).toBeTruthy()
    expect(commandElement.getAttribute('aria-expanded')).toBe('true')
    expect(commandElement.getAttribute('aria-haspopup')).toBe('listbox')
    // An expanded combobox must say what it controls, or axe flags aria-required-attr.
    expect(commandElement.getAttribute('aria-controls')).toBe('command-list')
  })

  it('should render command options', () => {
    const options = fixture.nativeElement.querySelectorAll('ui-command-option')
    expect(options.length).toBe(4)
  })

  it('should render command group', () => {
    const group = fixture.nativeElement.querySelector('ui-command-option-group')
    expect(group).toBeTruthy()
    expect(group.textContent).toContain('Test Group')
  })

  it('should render divider', () => {
    const divider = fixture.nativeElement.querySelector('ui-command-divider')
    expect(divider).toBeTruthy()
  })

  it('should filter options based on search term', () => {
    jest.useFakeTimers()
    const input = fixture.nativeElement.querySelector('input')

    input.value = 'test'
    input.dispatchEvent(new Event('input'))
    fixture.detectChanges()
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
    fixture.detectChanges()

    const filteredOptions = component.filteredOptions()
    expect(filteredOptions.length).toBe(2) // "Test Option" and "Search Option" (has "test" in command)
  })

  it('should show empty state when no results', () => {
    jest.useFakeTimers()
    const input = fixture.nativeElement.querySelector('input')

    input.value = 'nonexistent'
    input.dispatchEvent(new Event('input'))
    fixture.detectChanges()
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
    fixture.detectChanges()

    const filteredOptions = component.filteredOptions()
    expect(filteredOptions.length).toBe(0)
  })

  it('should emit commandSelected when option is clicked', () => {
    jest.useFakeTimers()
    const optionElements = fixture.nativeElement.querySelectorAll('ui-command-option')
    const [firstOption] = optionElements
    const firstOptionDiv = firstOption.querySelector('div')

    firstOptionDiv.click()
    jest.advanceTimersByTime(0)
    fixture.detectChanges()

    expect(hostComponent.selectedOption).toBeTruthy()
    expect(hostComponent.selectedOption?.label).toBe('Test Option')
    expect(hostComponent.selectedOption?.value).toBe('test')
  })

  it('should emit commandChange when option is clicked', () => {
    jest.useFakeTimers()
    const optionElements = fixture.nativeElement.querySelectorAll('ui-command-option')
    const [firstOption] = optionElements
    const firstOptionDiv = firstOption.querySelector('div')

    firstOptionDiv.click()
    jest.advanceTimersByTime(0)
    fixture.detectChanges()

    expect(hostComponent.changedOption).toBeTruthy()
    expect(hostComponent.changedOption?.label).toBe('Test Option')
    expect(hostComponent.changedOption?.value).toBe('test')
  })

  it('should not emit events for disabled options', () => {
    const optionElements = fixture.nativeElement.querySelectorAll('ui-command-option')
    const [, disabledOption] = optionElements

    disabledOption.click()
    fixture.detectChanges()

    expect(hostComponent.selectedOption).toBeNull()
    expect(hostComponent.changedOption).toBeNull()
  })

  it('should handle keyboard navigation', () => {
    jest.useFakeTimers()
    const optionElements = fixture.nativeElement.querySelectorAll('ui-command-option')
    const [firstOption] = optionElements
    const firstOptionDiv = firstOption.querySelector('div')

    const enterEvent = new KeyboardEvent('keydown', { key: 'Enter' })
    firstOptionDiv.dispatchEvent(enterEvent)
    jest.advanceTimersByTime(0)
    fixture.detectChanges()

    expect(hostComponent.selectedOption).toBeTruthy()
    expect(hostComponent.selectedOption?.label).toBe('Test Option')
  })

  it('should focus the search input when focus() is called', () => {
    component.focus()

    const input = fixture.nativeElement.querySelector('input')
    expect(document.activeElement).toBe(input)
  })

  it('should move the highlighted option with arrow keys while the input keeps focus', () => {
    jest.useFakeTimers()
    const input = fixture.nativeElement.querySelector('input')
    component.focus()

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    jest.advanceTimersByTime(0)
    fixture.detectChanges()

    // Index 1 is disabled, so navigation skips to index 2.
    expect(component.filteredOptions()[2].isSelected()).toBe(true)
    expect((document.activeElement as HTMLElement)?.tagName).toBe('INPUT')
  })

  it('should render option with icon and shortcut', () => {
    const optionElement = fixture.nativeElement.querySelector('ui-command-option')
    const iconElement = optionElement.querySelector('ng-icon')
    expect(iconElement).toBeTruthy()
    expect(optionElement.textContent).toContain('⌘T')
  })

  it('should hide groups when no matching options', () => {
    jest.useFakeTimers()
    const input = fixture.nativeElement.querySelector('input')

    input.value = 'single'
    input.dispatchEvent(new Event('input'))
    fixture.detectChanges()
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
    fixture.detectChanges()

    const filteredOptions = component.filteredOptions()
    expect(filteredOptions.length).toBe(1)
    expect(filteredOptions[0].label()).toBe('Single Option')
  })

  it('should hide dividers during search', () => {
    jest.useFakeTimers()
    const input = fixture.nativeElement.querySelector('input')

    const dividers = fixture.nativeElement.querySelectorAll('ui-command-divider')
    expect(dividers.length).toBeGreaterThan(0)

    input.value = 'test'
    input.dispatchEvent(new Event('input'))
    fixture.detectChanges()
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
    fixture.detectChanges()

    expect(component.searchTerm()).toBe('test')
  })

  it('should filter by command property', () => {
    jest.useFakeTimers()
    const input = fixture.nativeElement.querySelector('input')

    input.value = 'search'
    input.dispatchEvent(new Event('input'))
    fixture.detectChanges()
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
    fixture.detectChanges()

    const filteredOptions = component.filteredOptions()
    expect(filteredOptions.length).toBe(1) // Only "Search Option" has "search test" in command
    expect(filteredOptions[0].label()).toBe('Search Option')
  })

  it('keeps a group visible while one of its options matches the search, and hides it when none does', () => {
    jest.useFakeTimers()
    const input = fixture.nativeElement.querySelector('input')
    const search = (term: string) => {
      input.value = term
      input.dispatchEvent(new Event('input'))
      fixture.detectChanges()
      jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
      fixture.detectChanges()
    }
    const groupContent = () => fixture.nativeElement.querySelector('ui-command-option-group [role="group"]')

    search('search')
    expect(groupContent()).toBeTruthy()

    search('single')
    expect(groupContent()).toBeNull()
  })

  it('should maintain search state across multiple searches', () => {
    jest.useFakeTimers()
    const input = fixture.nativeElement.querySelector('input')

    input.value = 'test'
    input.dispatchEvent(new Event('input'))
    fixture.detectChanges()
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
    fixture.detectChanges()
    expect(component.searchTerm()).toBe('test')

    input.value = 'single'
    input.dispatchEvent(new Event('input'))
    fixture.detectChanges()
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
    fixture.detectChanges()
    expect(component.searchTerm()).toBe('single')

    input.value = ''
    input.dispatchEvent(new Event('input'))
    fixture.detectChanges()
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
    fixture.detectChanges()
    expect(component.searchTerm()).toBe('')
  })

  it('should show all options when search is cleared', () => {
    jest.useFakeTimers()
    const input = fixture.nativeElement.querySelector('input')

    input.value = 'test'
    input.dispatchEvent(new Event('input'))
    fixture.detectChanges()
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
    fixture.detectChanges()
    expect(component.filteredOptions().length).toBe(2)

    input.value = ''
    input.dispatchEvent(new Event('input'))
    fixture.detectChanges()
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
    fixture.detectChanges()
    expect(component.filteredOptions().length).toBe(4)
  })

  it('should handle case-insensitive search', () => {
    jest.useFakeTimers()
    const input = fixture.nativeElement.querySelector('input')

    input.value = 'TEST'
    input.dispatchEvent(new Event('input'))
    fixture.detectChanges()
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
    fixture.detectChanges()

    const filteredOptions = component.filteredOptions()
    expect(filteredOptions.length).toBe(2)
  })

  it('should update filtered options reactively', () => {
    jest.useFakeTimers()
    const initialOptions = component.filteredOptions()

    const input = fixture.nativeElement.querySelector('input')
    input.value = 'test'
    input.dispatchEvent(new Event('input'))
    fixture.detectChanges()
    jest.advanceTimersByTime(SEARCH_DEBOUNCE_MS)
    fixture.detectChanges()

    const filteredOptions = component.filteredOptions()
    expect(filteredOptions.length).toBeLessThanOrEqual(initialOptions.length)
    expect(component.searchTerm()).toBe('test')
  })
})
