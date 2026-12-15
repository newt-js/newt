import type { ComponentFixture } from '@angular/core/testing'
import { TestBed }               from '@angular/core/testing'
// --------------------------------------------------------
import { UiSpinner }             from './spinner'

describe('UiSpinner', () => {
  let component: UiSpinner
  let fixture: ComponentFixture<UiSpinner>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiSpinner],
    }).compileComponents()

    fixture = TestBed.createComponent(UiSpinner)
    component = fixture.componentInstance
    fixture.detectChanges()
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })
})
