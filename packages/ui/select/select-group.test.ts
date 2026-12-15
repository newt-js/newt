import type { ComponentFixture } from '@angular/core/testing'
import { TestBed }               from '@angular/core/testing'
// --------------------------------------------------------
import { UiSelectGroup }         from './select-group'
import { UiSelectLabel }         from './select-group'
import { UiSelectSeparator }     from './select-group'

describe('Select group primitives', () => {
  afterEach(() => {
    TestBed.resetTestingModule()
  })

  it('renders a select group with group semantics', async () => {
    await TestBed.configureTestingModule({
      imports: [UiSelectGroup],
    }).compileComponents()

    const fixture: ComponentFixture<UiSelectGroup> = TestBed.createComponent(UiSelectGroup)
    fixture.componentRef.setInput('class', 'custom-group')
    fixture.detectChanges()

    const hostElement = fixture.nativeElement as HTMLElement
    expect(hostElement).toHaveAttribute('data-slot', 'select-group')
    expect(hostElement).toHaveAttribute('role', 'group')
    expect(hostElement).toHaveClass('custom-group')
  })

  it('renders a select label with muted text styles', async () => {
    await TestBed.configureTestingModule({
      imports: [UiSelectLabel],
    }).compileComponents()

    const fixture: ComponentFixture<UiSelectLabel> = TestBed.createComponent(UiSelectLabel)
    fixture.detectChanges()

    const hostElement = fixture.nativeElement as HTMLElement
    expect(hostElement).toHaveAttribute('data-slot', 'select-label')
    expect(hostElement).toHaveClass('text-xs')
    expect(hostElement).toHaveClass('text-muted-foreground')
  })

  it('renders a select separator with separator semantics', async () => {
    await TestBed.configureTestingModule({
      imports: [UiSelectSeparator],
    }).compileComponents()

    const fixture: ComponentFixture<UiSelectSeparator> =
      TestBed.createComponent(UiSelectSeparator)
    fixture.detectChanges()

    const hostElement = fixture.nativeElement as HTMLElement
    expect(hostElement).toHaveAttribute('data-slot', 'select-separator')
    expect(hostElement).toHaveAttribute('role', 'separator')
    expect(hostElement).toHaveClass('block')
    expect(hostElement).toHaveClass('h-px')
    expect(hostElement).toHaveClass('bg-border')
  })
})
