import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { By }                      from '@angular/platform-browser'
// --------------------------------------------------------
import { UiKbd }                   from './kbd'

@Component({
  imports: [UiKbd],
  template: `
    <div class="flex items-center gap-2">
      <ui-kbd>Ctrl</ui-kbd>
      <span>+</span>
      <ui-kbd>X</ui-kbd>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class KbdTestHostComponent {}

describe('KbdComponent', () => {
  let component: UiKbd
  let fixture: ComponentFixture<UiKbd>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiKbd],
    }).compileComponents()

    fixture = TestBed.createComponent(UiKbd)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })
})

describe('kbd content', () => {
  let fixture: ComponentFixture<KbdTestHostComponent>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiKbd, KbdTestHostComponent],
    }).compileComponents()

    fixture = TestBed.createComponent(KbdTestHostComponent)
    fixture.detectChanges()
  })

  it('should render projected text content', () => {
    const kbdEls = fixture.debugElement.queryAll(By.css('kbd'))
    expect(kbdEls.length).toBe(2)
    expect(kbdEls[0].nativeElement.textContent.trim()).toBe('Ctrl')
    expect(kbdEls[1].nativeElement.textContent.trim()).toBe('X')
  })

  it('should maintain semantic kbd tag', () => {
    const kbdEl = fixture.debugElement.query(By.css('kbd')).nativeElement
    expect(kbdEl.tagName.toLowerCase()).toBe('kbd')
  })

  it('should be accessible via role', () => {
    const kbdEl = fixture.debugElement.query(By.css('kbd')).nativeElement
    expect(kbdEl.getAttribute('role')).toBeNull()
  })
})
