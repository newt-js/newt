import { ChangeDetectionStrategy }      from '@angular/core'
import { Component }                    from '@angular/core'
import type { ComponentFixture }        from '@angular/core/testing'
import { TestBed }                      from '@angular/core/testing'
import { By }                           from '@angular/platform-browser'
import { EVENT_MANAGER_PLUGINS }        from '@angular/platform-browser'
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
  ],
  template: `
    <ui-command>
      <ui-command-input placeholder="Search..." />
      <ui-command-list>
        <ui-command-option-group label="Group 1">
          <ui-command-option label="Option 1" value="opt1" />
        </ui-command-option-group>

        <ui-command-divider class="text-gray-400" />

        <ui-command-option-group label="Group 2">
          <ui-command-option label="Option 2" value="opt2" />
        </ui-command-option-group>
      </ui-command-list>
    </ui-command>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostComponent {}

@Component({
  selector: 'standalone-test',
  imports: [UiCommandDivider],
  template: `
    <ui-command-divider />
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class StandaloneTestComponent {}

describe('UiCommandDivider', () => {
  let fixture: ComponentFixture<TestHostComponent>
  let component: UiCommandDivider

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent, StandaloneTestComponent],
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
    component = fixture.debugElement.query(By.directive(UiCommandDivider)).componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should show divider when no search term', () => {
    const dividerElement = fixture.nativeElement.querySelector('ui-command-divider div')
    expect(dividerElement).toBeTruthy()
    expect(dividerElement.getAttribute('role')).toBe('separator')
  })

  it('should hide divider during search', async () => {
    const input = fixture.nativeElement.querySelector('input')

    input.value = 'option'
    input.dispatchEvent(new Event('input'))

    await new Promise(resolve => setTimeout(resolve, SEARCH_DEBOUNCE_MS))
    fixture.detectChanges()

    const dividerElement = fixture.nativeElement.querySelector('ui-command-divider div')
    expect(dividerElement).toBeFalsy()
  })

  it('should show divider when search is cleared', async () => {
    const input = fixture.nativeElement.querySelector('input')

    input.value = 'option'
    input.dispatchEvent(new Event('input'))

    await new Promise(resolve => setTimeout(resolve, SEARCH_DEBOUNCE_MS))
    fixture.detectChanges()

    let dividerElement = fixture.nativeElement.querySelector('ui-command-divider div')
    expect(dividerElement).toBeFalsy()

    input.value = ''
    input.dispatchEvent(new Event('input'))

    await new Promise(resolve => setTimeout(resolve, SEARCH_DEBOUNCE_MS))
    fixture.detectChanges()

    dividerElement = fixture.nativeElement.querySelector('ui-command-divider div')
    expect(dividerElement).toBeTruthy()
  })

  it('should work without command component context', () => {
    const standaloneFixture = TestBed.createComponent(StandaloneTestComponent)
    standaloneFixture.detectChanges()

    const dividerElement = standaloneFixture.nativeElement.querySelector('div')
    expect(dividerElement).toBeTruthy()
    expect(dividerElement.getAttribute('role')).toBe('separator')
  })

  it('should have correct CSS classes', () => {
    const dividerElement = fixture.nativeElement.querySelector('ui-command-divider div')
    expect(dividerElement.getAttribute('role')).toBe('separator')
    expect(dividerElement.className).toContain('-mx-1')
    expect(dividerElement.className).toContain('h-px')
    expect(dividerElement.className).toContain('bg-border')
  })

  it('should support custom CSS classes', () => {
    const dividerElement = fixture.nativeElement.querySelector('ui-command-divider div')
    expect(dividerElement.className).toContain('text-gray-400')
  })

  it('should respond to search term changes reactively', async () => {
    const input = fixture.nativeElement.querySelector('input')

    const searchTerms = ['opt1', 'opt2', 'nonexistent', '']

    for (const term of searchTerms) {
      input.value = term
      input.dispatchEvent(new Event('input'))

      await new Promise(resolve => setTimeout(resolve, SEARCH_DEBOUNCE_MS))
      fixture.detectChanges()

      const dividerElement = fixture.nativeElement.querySelector('ui-command-divider div')
      if (term === '') {
        expect(dividerElement).toBeTruthy()
      } else {
        expect(dividerElement).toBeFalsy()
      }
    }
  })
})
