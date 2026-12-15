import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
// --------------------------------------------------------
import { UiDropdownMenuContent }   from './dropdown-menu-content'

@Component({
  imports: [UiDropdownMenuContent],
  template: `
    <ui-dropdown-menu-content [class]="customClass">
      <div>Menu Content</div>
    </ui-dropdown-menu-content>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestComponent {
  customClass = ''
}

describe('UiDropdownMenuContent', () => {
  let component: TestComponent
  let fixture: ComponentFixture<TestComponent>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestComponent],
    }).compileComponents()

    fixture = TestBed.createComponent(TestComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('initializes component successfully', () => {
    expect(component).toBeTruthy()
  })

  it('hides content with display none', () => {
    const contentElement = fixture.nativeElement.querySelector('ui-dropdown-menu-content')
    expect(contentElement).toHaveStyle({ display: 'none' })
  })

  it('receives custom class input', () => {
    const dropdownContentEl = fixture.debugElement.children[0]
    const dropdownContentComponent = dropdownContentEl.componentInstance

    component.customClass = 'test-class'
    fixture.detectChanges()

    expect(dropdownContentComponent.class()).toBe('test-class')
  })
})

describe('UiDropdownMenuContent standalone', () => {
  let component: UiDropdownMenuContent
  let fixture: ComponentFixture<UiDropdownMenuContent>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiDropdownMenuContent],
    }).compileComponents()

    fixture = TestBed.createComponent(UiDropdownMenuContent)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('initializes component successfully', () => {
    expect(component).toBeTruthy()
  })

  it('exposes contentTemplate', () => {
    expect(component.contentTemplate).toBeTruthy()
  })

  it('exports as dropdownMenuContent', () => {
    expect(fixture.componentInstance).toBeInstanceOf(UiDropdownMenuContent)
  })
})
