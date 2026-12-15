import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { render }                  from '@testing-library/angular'
import { screen }                  from '@testing-library/angular'
// --------------------------------------------------------
import { UiCard }                  from './card'
import { UiCardImports }           from './card.imports'

describe('UiCard', () => {
  it('renders with default variant classes', async () => {
    const { debugElement } = await render(UiCard)

    const card = debugElement.nativeElement
    expect(card).toHaveClass('rounded-xl', 'bg-card', 'text-card-foreground')
    expect(card).toHaveClass('flex', 'flex-col', 'py-(--card-spacing)')
  })

  it('applies custom classes', async () => {
    const { debugElement } = await render(UiCard, {
      componentInputs: { class: 'custom-class' },
    })

    expect(debugElement.nativeElement).toHaveClass('custom-class')
  })

  it('projects content via ng-content', async () => {
    @Component({
      selector: 'test-host',
      imports: [UiCard],
      template: '<div ui-card>Projected content</div>',
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    await render(TestHostComponent)

    expect(screen.getByText('Projected content')).toBeInTheDocument()
  })

  it('sets data-size attribute based on size input', async () => {
    const { debugElement } = await render(UiCard, {
      componentInputs: { size: 'sm' },
    })

    expect(debugElement.nativeElement).toHaveAttribute('data-size', 'sm')
  })
})

describe('UiCardHeader', () => {
  it('renders with header variant classes', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-header>Header</div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const { container } = await render(TestHostComponent)

    const header = container.querySelector('[data-slot="card-header"]')
    expect(header).toHaveClass('grid', 'items-start', 'gap-1', 'px-(--card-spacing)')
  })

  it('applies border-b when headerBorder is true', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-header [headerBorder]="true">Header</div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const { container } = await render(TestHostComponent)

    expect(container.querySelector('[data-slot="card-header"]')).toHaveClass('border-b')
  })

  it('omits border-b when headerBorder is false', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-header>Header</div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const { container } = await render(TestHostComponent)

    expect(container.querySelector('[data-slot="card-header"]')).not.toHaveClass('border-b')
  })
})

describe('UiCardTitle', () => {
  it('renders string title via title input', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-title title="Test Title"></div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    await render(TestHostComponent)

    expect(screen.getByText('Test Title')).toBeInTheDocument()
  })

  it('renders template reference for title', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card>
          <div ui-card-title [title]="titleTpl">
            <ng-template #titleTpl><span>Custom Title</span></ng-template>
          </div>
        </div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    await render(TestHostComponent)

    expect(screen.getByText('Custom Title')).toBeInTheDocument()
  })

  it('applies title variant classes', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-title title="Title"></div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const { container } = await render(TestHostComponent)

    expect(container.querySelector('[data-slot="card-title"]')).toHaveClass('font-medium')
  })

  it('applies custom classes', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-title title="Title" class="w-full"></div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const { container } = await render(TestHostComponent)

    expect(container.querySelector('[data-slot="card-title"]')).toHaveClass('w-full')
  })
})

describe('UiCardDescription', () => {
  it('renders string description via description input', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-description description="Test Desc"></div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    await render(TestHostComponent)

    expect(screen.getByText('Test Desc')).toBeInTheDocument()
  })

  it('renders template reference for description', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card>
          <div ui-card-description [description]="descTpl">
            <ng-template #descTpl><span>Custom Desc</span></ng-template>
          </div>
        </div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    await render(TestHostComponent)

    expect(screen.getByText('Custom Desc')).toBeInTheDocument()
  })

  it('applies description variant classes', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-description description="Desc"></div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const { container } = await render(TestHostComponent)

    expect(container.querySelector('[data-slot="card-description"]')).toHaveClass('text-muted-foreground')
  })
})

describe('UiCardAction', () => {
  it('projects content via ng-content', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-action>Action label</div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    await render(TestHostComponent)

    expect(screen.getByText('Action label')).toBeInTheDocument()
  })

  it('applies action variant classes', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-action>Edit</div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const { container } = await render(TestHostComponent)

    expect(container.querySelector('[data-slot="card-action"]')).toHaveClass('col-start-2', 'self-start')
  })

  it('applies custom classes', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-action class="w-full">Edit</div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const { container } = await render(TestHostComponent)

    expect(container.querySelector('[data-slot="card-action"]')).toHaveClass('w-full')
  })
})

describe('UiCardContent', () => {
  it('renders with content variant classes', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-content>Body</div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const { container } = await render(TestHostComponent)

    expect(container.querySelector('[data-slot="card-content"]')).toHaveClass('px-(--card-spacing)')
  })

  it('applies custom classes', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-content class="w-full">Body</div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const { container } = await render(TestHostComponent)

    expect(container.querySelector('[data-slot="card-content"]')).toHaveClass('w-full')
  })

  it('projects content via ng-content', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-content>Projected body</div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    await render(TestHostComponent)

    expect(screen.getByText('Projected body')).toBeInTheDocument()
  })
})

describe('UiCardFooter', () => {
  it('renders with footer variant classes', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-footer>Footer</div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const { container } = await render(TestHostComponent)

    const footer = container.querySelector('[data-slot="card-footer"]')
    expect(footer).toHaveClass('flex', 'items-center', 'p-(--card-spacing)')
  })

  it('applies border-t when footerBorder is true', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-footer [footerBorder]="true">Footer</div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const { container } = await render(TestHostComponent)

    expect(container.querySelector('[data-slot="card-footer"]')).toHaveClass('border-t')
  })

  it('applies custom classes', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-footer class="w-full">Footer</div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    const { container } = await render(TestHostComponent)

    expect(container.querySelector('[data-slot="card-footer"]')).toHaveClass('w-full')
  })

  it('projects content via ng-content', async () => {
    @Component({
      selector: 'test-host',
      imports: [...UiCardImports],
      template: `
        <div ui-card><div ui-card-footer>Footer content</div></div>
      `,
      changeDetection: ChangeDetectionStrategy.Eager,
    })
    class TestHostComponent {}

    await render(TestHostComponent)

    expect(screen.getByText('Footer content')).toBeInTheDocument()
  })
})
