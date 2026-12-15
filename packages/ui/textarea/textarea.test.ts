import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { signal }                  from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { FormControl }             from '@angular/forms'
import { FormGroup }               from '@angular/forms'
import { FormsModule }             from '@angular/forms'
import { ReactiveFormsModule }     from '@angular/forms'
import { By }                      from '@angular/platform-browser'
import { UiInputGroup }            from '@newt-js/ui/input-group'
// --------------------------------------------------------
import { UiTextarea }              from './textarea'

@Component({
  imports: [UiTextarea],
  template: `
    <textarea ui-textarea [class]="extraClass()"></textarea>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostComponent {
  readonly extraClass = signal('')
}

@Component({
  imports: [UiTextarea, FormsModule],
  template: `
    <textarea ui-textarea [(ngModel)]="comment"></textarea>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostWithNgModelComponent {
  comment = 'initial'
}

@Component({
  imports: [UiTextarea, ReactiveFormsModule],
  template: `
    <form [formGroup]="form">
      <textarea ui-textarea formControlName="bio" (valueChange)="changes.push($event)"></textarea>
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostWithReactiveFormComponent {
  readonly form = new FormGroup({ bio: new FormControl('typed') })
  readonly changes: string[] = []
}

@Component({
  imports: [UiTextarea, UiInputGroup],
  template: `
    <ui-input-group>
      <textarea ui-textarea></textarea>
    </ui-input-group>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestHostInsideGroupComponent {}

describe('UiTextarea', () => {
  let fixture: ComponentFixture<TestHostComponent>
  let textarea: HTMLTextAreaElement

  const type = (element: HTMLTextAreaElement, value: string) => {
    element.value = value
    element.dispatchEvent(new Event('input'))
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TestHostComponent] }).compileComponents()

    fixture = TestBed.createComponent(TestHostComponent)
    fixture.detectChanges()
    textarea = fixture.debugElement.query(By.directive(UiTextarea)).nativeElement
  })

  it('applies the variant classes to the host textarea', () => {
    expect(textarea.className).not.toBe('')
  })

  it('merges the class input on top of the variants', () => {
    fixture.componentInstance.extraClass.set('h-40')
    fixture.detectChanges()

    expect(textarea.className).toContain('h-40')
  })

  it('marks itself with the textarea slot when it stands alone', () => {
    expect(textarea.getAttribute('data-slot')).toBe('textarea')
  })

  it('reflects what the user types back into its value', () => {
    type(textarea, 'hello')

    const component = fixture.debugElement.query(By.directive(UiTextarea)).componentInstance
    expect(component['current']()).toBe('hello')
  })

  it('disables the underlying textarea', () => {
    const component = fixture.debugElement.query(By.directive(UiTextarea)).componentInstance

    component.disable(true)
    expect(textarea.disabled).toBe(true)

    component.disable(false)
    expect(textarea.disabled).toBe(false)
  })

  describe('as a ControlValueAccessor', () => {
    it('writes the initial ngModel value into the element', async () => {
      const host = TestBed.createComponent(TestHostWithNgModelComponent)
      host.detectChanges()
      await host.whenStable()
      host.detectChanges()

      const element: HTMLTextAreaElement = host.debugElement.query(By.directive(UiTextarea)).nativeElement
      expect(element.value).toBe('initial')
    })

    it('pushes typed text back to the ngModel', async () => {
      const host = TestBed.createComponent(TestHostWithNgModelComponent)
      host.detectChanges()
      await host.whenStable()

      const element: HTMLTextAreaElement = host.debugElement.query(By.directive(UiTextarea)).nativeElement
      type(element, 'edited')
      await host.whenStable()

      expect(host.componentInstance.comment).toBe('edited')
    })

    it('follows a reactive control in both directions', async () => {
      const host = TestBed.createComponent(TestHostWithReactiveFormComponent)
      host.detectChanges()
      await host.whenStable()
      host.detectChanges()

      const element: HTMLTextAreaElement = host.debugElement.query(By.directive(UiTextarea)).nativeElement
      expect(element.value).toBe('typed')

      type(element, 'from the user')
      expect(host.componentInstance.form.controls.bio.value).toBe('from the user')
    })

    it('emits nothing on a form write, and valueChange once on input', async () => {
      const host = TestBed.createComponent(TestHostWithReactiveFormComponent)
      host.detectChanges()
      await host.whenStable()

      host.componentInstance.form.controls.bio.setValue('from the form')
      host.detectChanges()
      expect(host.componentInstance.changes).toEqual([])

      const element: HTMLTextAreaElement = host.debugElement.query(By.directive(UiTextarea)).nativeElement
      type(element, 'from the user')
      expect(host.componentInstance.changes).toEqual(['from the user'])
    })

    it('disables the element when the control is disabled', async () => {
      const host = TestBed.createComponent(TestHostWithReactiveFormComponent)
      host.detectChanges()
      await host.whenStable()

      const element: HTMLTextAreaElement = host.debugElement.query(By.directive(UiTextarea)).nativeElement
      host.componentInstance.form.controls.bio.disable()
      host.detectChanges()

      expect(element.disabled).toBe(true)
    })
  })

  // Inside an input group the textarea is the group's control, and the group styles
  // it through `*:data-[slot=input-group-control]`.
  it('switches to the input-group-control slot inside an input group', () => {
    const host = TestBed.createComponent(TestHostInsideGroupComponent)
    host.detectChanges()

    const element: HTMLTextAreaElement = host.debugElement.query(By.directive(UiTextarea)).nativeElement
    expect(element.getAttribute('data-slot')).toBe('input-group-control')
  })
})
