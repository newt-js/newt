import { ChangeDetectionStrategy }  from '@angular/core'
import { Component }                from '@angular/core'
import { By }                       from '@angular/platform-browser'
import { provideIcons }             from '@ng-icons/core'
import { lucideInbox }              from '@ng-icons/lucide'
import { render }                   from '@testing-library/angular'
import { screen }                   from '@testing-library/angular'
// --------------------------------------------------------
import { UiEmpty }                  from './empty'
import { emptyDescriptionVariants } from './empty.variants'
import { emptyIconVariants }        from './empty.variants'
import { emptyTitleVariants }       from './empty.variants'
import { emptyVariants }            from './empty.variants'

describe('UiEmpty', () => {
  it('should render with default empty classes', async () => {
    const { fixture } = await render(UiEmpty)

    const emptyElement = fixture.debugElement.nativeElement
    expect(emptyElement).toHaveClass(emptyVariants())
  })

  it('should apply custom classes', async () => {
    const { fixture } = await render(UiEmpty, { inputs: { class: 'custom-class' } })

    const emptyElement = fixture.debugElement.nativeElement
    expect(emptyElement).toHaveClass('custom-class')
  })

  it('should render image when provided', async () => {
    const url = 'url'
    await render(UiEmpty, { inputs: { image: url } })

    const imageElement = screen.getByAltText('Empty')
    expect(imageElement).toBeVisible()
    expect(imageElement).toHaveAttribute('src', url)
    expect(imageElement).toHaveClass('mx-auto')
  })

  it('renders an icon when a name string is provided', async () => {
    await render(UiEmpty, {
      inputs: { icon: 'lucideInbox' },
      providers: [provideIcons({ lucideInbox })],
    })

    const iconElement = screen.getByTestId('icon')
    expect(iconElement).toBeVisible()
    expect(iconElement).toHaveClass(emptyIconVariants())

    const ngIcon = iconElement.querySelector('ng-icon')
    expect(ngIcon).toBeVisible()
    expect(ngIcon).toHaveClass('size-4!')
  })

  it('should render title when provided', async () => {
    const title = 'No data'
    await render(UiEmpty, { inputs: { title: title } })

    const titleElement = screen.getByText(title)
    expect(titleElement).toBeVisible()
    expect(titleElement).toHaveClass(emptyTitleVariants())
  })

  it('should render description when provided', async () => {
    const description = 'No data found'
    await render(UiEmpty, { inputs: { description: description } })

    const descriptionElement = screen.getByText(description)
    expect(descriptionElement).toBeVisible()
    expect(descriptionElement).toHaveClass(emptyDescriptionVariants())
  })

  it('renders image over icon when both are provided', async () => {
    await render(UiEmpty, {
      inputs: { icon: 'lucideInbox', image: 'url' },
      providers: [provideIcons({ lucideInbox })],
    })

    const imageElement = screen.getByAltText('Empty')
    const iconElement = screen.queryByTestId('icon')
    expect(imageElement).toBeVisible()
    expect(imageElement).toHaveAttribute('src', 'url')
    expect(iconElement).toBeNull()
  })

  it('should render template ref when provided for image', async () => {
    @Component({
      selector: 'test-host',
      imports: [UiEmpty],
      template: `
        <ui-empty [image]="image" />

        <ng-template #image>
          <svg viewBox="0 0 10 10"></svg>
        </ng-template>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const hostFixture = (await render(TestHostComponent)).fixture

    const imageElement = hostFixture.debugElement.query(By.css('svg'))
    expect(imageElement).toBeTruthy()
    expect(imageElement.nativeElement.tagName.toLowerCase()).toBe('svg')
    expect(imageElement.nativeElement).toHaveAttribute('viewBox', '0 0 10 10')
  })

  it('should render template ref when provided for title', async () => {
    @Component({
      selector: 'test-host',
      imports: [UiEmpty],
      template: `
        <ui-empty [title]="title" />

        <ng-template #title>
          <span>Title</span>
        </ng-template>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const hostFixture = (await render(TestHostComponent)).fixture

    const titleElement = hostFixture.debugElement.query(By.css('span')).nativeElement
    expect(titleElement).toBeVisible()
    expect(titleElement).toHaveTextContent('Title')
  })

  it('should render template ref when provided for description', async () => {
    @Component({
      selector: 'test-host',
      imports: [UiEmpty],
      template: `
        <ui-empty [description]="description" />

        <ng-template #description>
          <span class="text-orange-400">Description</span>
        </ng-template>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const hostFixture = (await render(TestHostComponent)).fixture

    const descriptionElement = hostFixture.debugElement.query(By.css('span')).nativeElement
    expect(descriptionElement).toBeVisible()
    expect(descriptionElement).toHaveTextContent('Description')
    expect(descriptionElement).toHaveClass('text-orange-400')
  })

  it('should render template ref when provided for actions', async () => {
    @Component({
      selector: 'test-host',
      imports: [UiEmpty],
      template: `
        <ui-empty [actions]="[action]" />

        <ng-template #action>
          <button ui-button type="button">Action</button>
        </ng-template>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    await render(TestHostComponent)

    const btn = screen.getByRole('button', { name: 'Action' })
    expect(btn).toBeVisible()
    expect(btn).toHaveAttribute('ui-button')
  })
})
