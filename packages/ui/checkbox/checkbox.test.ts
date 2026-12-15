import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { inject }                  from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { FormBuilder }             from '@angular/forms'
import type { FormGroup }          from '@angular/forms'
import { FormsModule }             from '@angular/forms'
import { ReactiveFormsModule }     from '@angular/forms'
import { By }                      from '@angular/platform-browser'
import { EVENT_MANAGER_PLUGINS }   from '@angular/platform-browser'
import { UiEventManagerPlugin }    from '@newt-js/ui/core'
// --------------------------------------------------------
import { UiCheckbox }              from './checkbox'

@Component({
  imports: [UiCheckbox, FormsModule],
  template: `
    <span ui-checkbox>Default</span>
    <span ui-checkbox disabled="true">Disabled</span>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostComponent {}

@Component({
  imports: [UiCheckbox, FormsModule],
  template: `
    <span ui-checkbox [(ngModel)]="checked" (checkedChange)="changes.push($event)">Checked</span>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostWithNgModelComponent {
  checked = false
  readonly changes: boolean[] = []
}

@Component({
  imports: [UiCheckbox, ReactiveFormsModule],
  template: `
    <form [formGroup]="form">
      <span ui-checkbox formControlName="termsCheckbox">Agree to Terms</span>
      <span ui-checkbox formControlName="newsletterCheckbox">Subscribe to Newsletter</span>
      <span ui-checkbox formControlName="privacyCheckbox">Accept Privacy Policy</span>
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostWithReactiveFormsComponent {
  private fb = inject(FormBuilder)
  form: FormGroup

  constructor() {
    this.form = this.fb.group({
      termsCheckbox: [false],
      newsletterCheckbox: [true],
      privacyCheckbox: [{ value: false, disabled: true }],
    })
  }
}

describe('UiCheckbox', () => {
  let fixture: ComponentFixture<TestHostComponent>
  let fixtureWithNgModel: ComponentFixture<TestHostWithNgModelComponent>
  let testHostWithNgModelComponent: TestHostWithNgModelComponent
  let checkboxElements: HTMLInputElement[]

  beforeEach(async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)

    await TestBed.configureTestingModule({
      imports: [TestHostComponent, TestHostWithNgModelComponent],
      providers: [
        {
          provide: EVENT_MANAGER_PLUGINS,
          useClass: UiEventManagerPlugin,
          multi: true,
        },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(TestHostComponent)
    fixture.detectChanges()

    fixtureWithNgModel = TestBed.createComponent(TestHostWithNgModelComponent)
    testHostWithNgModelComponent = fixtureWithNgModel.componentInstance
    fixtureWithNgModel.detectChanges()

    checkboxElements = fixture.debugElement.queryAll(By.css('input[type="checkbox"]')).map(el => el.nativeElement)
  })

  describe('Base Classes', () => {
    it('should have base classes for all checkboxes', () => {
      const baseClasses = [
        'cursor-[unset]',
        'peer',
        'appearance-none',
        'border',
        'transition',
        'shadow-sm',
        'hover:shadow-md',
        'focus-visible:ring-3',
        'focus-visible:ring-ring/50',
      ]

      checkboxElements.forEach(checkbox => {
        baseClasses.forEach(cls => {
          expect(checkbox.classList).toContain(cls)
        })
      })
    })
  })

  describe('Disabled State', () => {
    it('should apply disabled classes', () => {
      const disabledCheckbox = checkboxElements[1]

      expect(disabledCheckbox.disabled).toBeTruthy()
      expect(disabledCheckbox).toHaveClass('disabled:cursor-not-allowed disabled:opacity-50')
    })
  })

  describe('Checked State', () => {
    it('should bind checked property from ngModel', async () => {
      const checkboxDe = fixtureWithNgModel.debugElement.query(By.directive(UiCheckbox))
      const inputElement: HTMLInputElement = checkboxDe.nativeElement.querySelector('input[type="checkbox"]')
      testHostWithNgModelComponent.checked = true
      fixtureWithNgModel.detectChanges()
      await fixtureWithNgModel.whenStable()
      fixtureWithNgModel.detectChanges()
      expect(inputElement.checked).toBe(true)
    })

    it('emits nothing on a form write, and checkedChange once on a click', async () => {
      const checkboxDe = fixtureWithNgModel.debugElement.query(By.directive(UiCheckbox))
      const inputElement: HTMLInputElement = checkboxDe.nativeElement.querySelector('input[type="checkbox"]')
      testHostWithNgModelComponent.checked = true
      fixtureWithNgModel.detectChanges()
      await fixtureWithNgModel.whenStable()
      expect(testHostWithNgModelComponent.changes).toEqual([])

      inputElement.click()
      fixtureWithNgModel.detectChanges()
      expect(testHostWithNgModelComponent.changes).toEqual([false])
    })

    it('should update ngModel when checkbox is clicked', async () => {
      const checkboxDe = fixtureWithNgModel.debugElement.query(By.directive(UiCheckbox))
      const inputElement: HTMLInputElement = checkboxDe.nativeElement.querySelector('input[type="checkbox"]')
      expect(testHostWithNgModelComponent.checked).toBe(false)
      inputElement.click()
      fixtureWithNgModel.detectChanges()
      await fixtureWithNgModel.whenStable()
      expect(testHostWithNgModelComponent.checked).toBe(true)
    })
  })
})

describe('UiCheckbox with Reactive Forms', () => {
  let fixture: ComponentFixture<TestHostWithReactiveFormsComponent>
  let component: TestHostWithReactiveFormsComponent
  let checkboxElements: HTMLInputElement[]

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostWithReactiveFormsComponent, UiCheckbox, ReactiveFormsModule],
      providers: [
        {
          provide: EVENT_MANAGER_PLUGINS,
          useClass: UiEventManagerPlugin,
          multi: true,
        },
      ],
    }).compileComponents()

    fixture = TestBed.createComponent(TestHostWithReactiveFormsComponent)
    component = fixture.componentInstance
    fixture.detectChanges()

    checkboxElements = fixture.debugElement.queryAll(By.css('input[type="checkbox"]')).map(el => el.nativeElement)
  })

  it('should initialize form controls with correct initial values', () => {
    const [termsCheckbox, newsletterCheckbox, privacyCheckbox] = checkboxElements

    expect(termsCheckbox.checked).toBeFalsy()
    expect(component.form.get('termsCheckbox')?.value).toBeFalsy()

    expect(newsletterCheckbox.checked).toBeTruthy()
    expect(component.form.get('newsletterCheckbox')?.value).toBeTruthy()

    expect(privacyCheckbox.disabled).toBeTruthy()
    expect(privacyCheckbox.checked).toBeFalsy()
  })

  it('should update form control value when checkbox is clicked', () => {
    const [termsCheckbox, newsletterCheckbox] = checkboxElements

    termsCheckbox.click()
    fixture.detectChanges()

    expect(termsCheckbox.checked).toBeTruthy()
    expect(component.form.get('termsCheckbox')?.value).toBeTruthy()

    newsletterCheckbox.click()
    fixture.detectChanges()

    expect(newsletterCheckbox.checked).toBeFalsy()
    expect(component.form.get('newsletterCheckbox')?.value).toBeFalsy()
  })

  it('should update checkbox when form control value is changed programmatically', () => {
    const [termsCheckbox, newsletterCheckbox] = checkboxElements

    component.form.get('termsCheckbox')?.setValue(true)
    component.form.get('newsletterCheckbox')?.setValue(false)
    fixture.detectChanges()

    expect(termsCheckbox.checked).toBeTruthy()
    expect(newsletterCheckbox.checked).toBeFalsy()
  })

  it('should prevent changes to disabled checkbox', () => {
    const privacyCheckbox = checkboxElements[2]

    privacyCheckbox.click()
    fixture.detectChanges()

    expect(privacyCheckbox.checked).toBeFalsy()
    expect(component.form.get('privacyCheckbox')?.disabled).toBeTruthy()
  })

  it('should be able to enable and disable form controls', () => {
    const privacyCheckbox = checkboxElements[2]
    const privacyControl = component.form.get('privacyCheckbox')

    privacyControl?.enable()
    fixture.detectChanges()

    expect(privacyCheckbox.disabled).toBeFalsy()

    privacyControl?.disable()
    fixture.detectChanges()

    expect(privacyCheckbox.disabled).toBeTruthy()
  })
})
