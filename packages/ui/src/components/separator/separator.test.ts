import type { ComponentFixture } from '@angular/core/testing'
import { TestBed }               from '@angular/core/testing'
// --------------------------------------------------------
import { UiSeparator }           from './separator'

describe('UiSeparator', () => {
  let component: UiSeparator
  let fixture: ComponentFixture<UiSeparator>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiSeparator],
    }).compileComponents()

    fixture = TestBed.createComponent(UiSeparator)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should render horizontal by default', () => {
    const separatorElement = fixture.nativeElement
    expect(separatorElement.getAttribute('data-orientation')).toBe('horizontal')
  })

  it('should render vertical when set', () => {
    fixture.componentRef.setInput('orientation', 'vertical')
    fixture.detectChanges()

    const separatorElement = fixture.nativeElement
    expect(separatorElement.getAttribute('data-orientation')).toBe('vertical')
  })

  it('is decorative by default with role="none"', () => {
    const separatorElement = fixture.nativeElement
    expect(separatorElement.getAttribute('role')).toBe('none')
    expect(separatorElement.getAttribute('aria-orientation')).toBeNull()
  })

  it('exposes role="separator" when decorative is false', () => {
    fixture.componentRef.setInput('decorative', false)
    fixture.componentRef.setInput('orientation', 'vertical')
    fixture.detectChanges()

    const separatorElement = fixture.nativeElement
    expect(separatorElement.getAttribute('role')).toBe('separator')
    expect(separatorElement.getAttribute('aria-orientation')).toBe('vertical')
  })
})
