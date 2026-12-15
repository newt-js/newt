import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { ComponentFixture }   from '@angular/core/testing'
import { TestBed }                 from '@angular/core/testing'
import { By }                      from '@angular/platform-browser'
import { NgIcon }                  from '@ng-icons/core'
import { provideIcons }            from '@ng-icons/core'
import { lucideInfo }              from '@ng-icons/lucide'
// --------------------------------------------------------
import { UiAlert }                 from './alert'

@Component({
  selector: 'test-host-component',
  imports: [UiAlert, NgIcon],
  template: `
    <ng-template #iconTemplate><ng-icon name="lucideInfo" /></ng-template>
    <ui-alert title="Test Title" description="Test Description" [icon]="iconTemplate" class="w-1/2" />
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  viewProviders: [provideIcons({ lucideInfo })],
})
class TestHostComponent {}

describe('UiAlert', () => {
  let fixture: ComponentFixture<TestHostComponent>

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiAlert, TestHostComponent],
    }).compileComponents()

    fixture = TestBed.createComponent(TestHostComponent)
    fixture.detectChanges()
  })

  it('creates the component', () => {
    const alert = fixture.debugElement.query(By.directive(UiAlert))
    expect(alert).toBeTruthy()
  })

  it('renders title and description', () => {
    const alert = fixture.debugElement.query(By.directive(UiAlert)).nativeElement
    const titleElement = alert.querySelector('[data-slot="alert-title"]')
    const descriptionElement = alert.querySelector('[data-slot="alert-description"]')
    expect(titleElement).toBeTruthy()
    expect(titleElement?.textContent).toContain('Test Title')
    expect(descriptionElement).toBeTruthy()
    expect(descriptionElement?.textContent).toContain('Test Description')
  })

  it('applies custom classes', () => {
    const alert = fixture.debugElement.query(By.directive(UiAlert)).nativeElement
    expect(alert.classList).toContain('w-1/2')
    expect(alert.getAttribute('data-slot')).toBe('alert')
    expect(alert.getAttribute('role')).toBe('alert')
  })

  it('renders icon when icon template is provided', () => {
    const alert = fixture.debugElement.query(By.directive(UiAlert)).nativeElement
    const iconElement = alert.querySelector('[data-slot="alert-icon"]')
    const iconComponent = alert.querySelector('ng-icon')

    expect(iconElement).toBeTruthy()
    expect(iconComponent).toBeTruthy()
    expect(iconComponent?.getAttribute('name')).toBe('lucideInfo')
  })

  it('renders only description when title is omitted', () => {
    @Component({
      selector: 'test-host-description-only',
      imports: [UiAlert],
      template: `
        <ui-alert description="Only description provided" />
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostDescriptionOnly {}

    const descOnlyFixture = TestBed.createComponent(TestHostDescriptionOnly)
    descOnlyFixture.detectChanges()

    const alert = descOnlyFixture.debugElement.query(By.directive(UiAlert)).nativeElement
    const titleElement = alert.querySelector('[data-slot="alert-title"]')
    const descriptionElement = alert.querySelector('[data-slot="alert-description"]')

    expect(titleElement).toBeNull()
    expect(descriptionElement).toBeTruthy()
    expect(descriptionElement?.textContent).toContain('Only description provided')
  })

  it('renders only title when description is omitted', () => {
    @Component({
      selector: 'test-host-title-only',
      imports: [UiAlert],
      template: `
        <ui-alert title="Only title provided" />
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostTitleOnly {}

    const titleOnlyFixture = TestBed.createComponent(TestHostTitleOnly)
    titleOnlyFixture.detectChanges()

    const alert = titleOnlyFixture.debugElement.query(By.directive(UiAlert)).nativeElement
    const titleElement = alert.querySelector('[data-slot="alert-title"]')
    const descriptionElement = alert.querySelector('[data-slot="alert-description"]')

    expect(titleElement).toBeTruthy()
    expect(titleElement?.textContent).toContain('Only title provided')
    expect(descriptionElement).toBeNull()
  })

  it('does not render title when empty string is provided', () => {
    @Component({
      selector: 'test-host-empty-title',
      imports: [UiAlert],
      template: `
        <ui-alert title="" description="Description with empty title" />
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostEmptyTitle {}

    const emptyTitleFixture = TestBed.createComponent(TestHostEmptyTitle)
    emptyTitleFixture.detectChanges()

    const alert = emptyTitleFixture.debugElement.query(By.directive(UiAlert)).nativeElement
    const titleElement = alert.querySelector('[data-slot="alert-title"]')
    const descriptionElement = alert.querySelector('[data-slot="alert-description"]')

    expect(titleElement).toBeNull()
    expect(descriptionElement).toBeTruthy()
    expect(descriptionElement?.textContent).toContain('Description with empty title')
  })

  it('does not render description when empty string is provided', () => {
    @Component({
      selector: 'test-host-empty-description',
      imports: [UiAlert],
      template: `
        <ui-alert title="Title with empty description" description="" />
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostEmptyDescription {}

    const emptyDescFixture = TestBed.createComponent(TestHostEmptyDescription)
    emptyDescFixture.detectChanges()

    const alert = emptyDescFixture.debugElement.query(By.directive(UiAlert)).nativeElement
    const titleElement = alert.querySelector('[data-slot="alert-title"]')
    const descriptionElement = alert.querySelector('[data-slot="alert-description"]')

    expect(titleElement).toBeTruthy()
    expect(titleElement?.textContent).toContain('Title with empty description')
    expect(descriptionElement).toBeNull()
  })

  it('does not render icon when icon is not provided', () => {
    @Component({
      selector: 'test-host-no-icon',
      imports: [UiAlert],
      template: `
        <ui-alert title="No icon" description="Alert without icon" />
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostNoIcon {}

    const noIconFixture = TestBed.createComponent(TestHostNoIcon)
    noIconFixture.detectChanges()

    const alert = noIconFixture.debugElement.query(By.directive(UiAlert)).nativeElement
    const iconElement = alert.querySelector('[data-slot="alert-icon"]')

    expect(iconElement).toBeNull()
  })

  it('renders destructive icon automatically for destructive type', () => {
    @Component({
      selector: 'test-host-destructive',
      imports: [UiAlert],
      template: `
        <ui-alert variant="destructive" title="Error" description="Something went wrong" />
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostDestructive {}

    const destructiveFixture = TestBed.createComponent(TestHostDestructive)
    destructiveFixture.detectChanges()

    const alert = destructiveFixture.debugElement.query(By.directive(UiAlert)).nativeElement
    const iconElement = alert.querySelector('[data-slot="alert-icon"]')
    const iconComponent = alert.querySelector('ng-icon')

    expect(iconElement).toBeTruthy()
    expect(iconComponent).toBeTruthy()
  })

  it('renders action when action template is provided', () => {
    @Component({
      selector: 'test-host-action',
      imports: [UiAlert],
      template: `
        <ng-template #actionTemplate><button type="button">Action</button></ng-template>
        <ui-alert title="Title" description="Description" [action]="actionTemplate" />
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostAction {}

    const actionFixture = TestBed.createComponent(TestHostAction)
    actionFixture.detectChanges()

    const alert = actionFixture.debugElement.query(By.directive(UiAlert)).nativeElement
    const actionElement = alert.querySelector('[data-slot="alert-action"]')
    const buttonElement = alert.querySelector('button')

    expect(alert.getAttribute('role')).toBe('status')
    expect(actionElement).toBeTruthy()
    expect(buttonElement).toBeTruthy()
    expect(buttonElement?.textContent).toContain('Action')
  })

  it('does not render action when action is not provided', () => {
    @Component({
      selector: 'test-host-no-action',
      imports: [UiAlert],
      template: `
        <ui-alert title="Title" description="Description" />
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostNoAction {}

    const noActionFixture = TestBed.createComponent(TestHostNoAction)
    noActionFixture.detectChanges()

    const alert = noActionFixture.debugElement.query(By.directive(UiAlert)).nativeElement
    const actionElement = alert.querySelector('[data-slot="alert-action"]')

    expect(actionElement).toBeNull()
  })
})
