import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { By }                      from '@angular/platform-browser'
// --------------------------------------------------------
import { UiKbd }                   from './kbd'
import { UiKbdGroup }              from './kbd-group'

@Component({
  imports: [UiKbdGroup, UiKbd],
  template: `
    <ui-kbd-group>
      <ui-kbd>Ctrl</ui-kbd>
      <ui-kbd>Shift</ui-kbd>
      <ui-kbd>N</ui-kbd>
    </ui-kbd-group>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class KbdGroupTestHostComponent {}

describe('KbdGroupComponent', () => {
  let component: UiKbdGroup
  let fixture: ComponentFixture<UiKbdGroup>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiKbdGroup],
    }).compileComponents()

    fixture = TestBed.createComponent(UiKbdGroup)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })
})

describe('kbd group content', () => {
  let fixture: ComponentFixture<KbdGroupTestHostComponent>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiKbd, UiKbdGroup],
    }).compileComponents()

    fixture = TestBed.createComponent(KbdGroupTestHostComponent)
    fixture.detectChanges()
  })

  it('should render the projected Kbd components', () => {
    const kbdEls = fixture.debugElement.queryAll(By.css('ui-kbd'))
    expect(kbdEls.length).toBe(3)
  })

  it('should render the correct order of projected keys', () => {
    const textContents = fixture.debugElement.queryAll(By.css('kbd')).map(el => el.nativeElement.textContent.trim())
    expect(textContents).toEqual(['Ctrl', 'Shift', 'N'])
  })

  it('should maintain semantic structure (kbd inside group)', () => {
    const groupDiv = fixture.debugElement.query(By.css('ui-kbd-group')).nativeElement
    const innerKbds = groupDiv.querySelectorAll('kbd')
    expect(innerKbds.length).toBe(3)
  })
})
