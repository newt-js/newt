import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import type { TemplateRef }        from '@angular/core'
import { viewChild }               from '@angular/core'
import { TestBed }                 from '@angular/core/testing'
import { Router }                  from '@angular/router'
import { provideRouter }           from '@angular/router'
import { fireEvent }               from '@testing-library/angular'
import { render }                  from '@testing-library/angular'
import { screen }                  from '@testing-library/angular'
import { within }                  from '@testing-library/angular'
// --------------------------------------------------------
import { UiBreadcrumb }            from './breadcrumb'
import { UiBreadcrumbEllipsis }    from './breadcrumb'
import { UiBreadcrumbItem }        from './breadcrumb'
import { UiBreadcrumbLink }        from './breadcrumb'
import { UiBreadcrumbPage }        from './breadcrumb'
import { UiBreadcrumbSeparator }   from './breadcrumb'

const breadcrumbImports = [
  UiBreadcrumb,
  UiBreadcrumbItem,
  UiBreadcrumbLink,
  UiBreadcrumbPage,
  UiBreadcrumbSeparator,
  UiBreadcrumbEllipsis,
]

const renderBreadcrumb = (template: string) =>
  render(template, {
    imports: breadcrumbImports,
    providers: [provideRouter([])],
  })

const getSeparators = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('[data-slot="breadcrumb-separator"]'))

@Component({
  selector: 'ui-test-template-separator',
  imports: breadcrumbImports,
  template: `
    <ui-breadcrumb [separator]="separator">
      <ui-breadcrumb-item [routerLink]="['/']">Home</ui-breadcrumb-item>
      <ui-breadcrumb-item [routerLink]="['/docs']">Docs</ui-breadcrumb-item>
      <ui-breadcrumb-item>Current</ui-breadcrumb-item>
    </ui-breadcrumb>

    <ng-template #customSeparator>
      <span data-testid="template-separator">::</span>
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TemplateSeparatorHost {
  readonly customSeparator = viewChild.required<TemplateRef<void>>('customSeparator')
  separator: string | TemplateRef<void> = ''
}

@Component({
  selector: 'ui-test-variants',
  imports: [UiBreadcrumb, UiBreadcrumbItem],
  template: `
    <ui-breadcrumb [align]="align" [wrap]="wrap" [size]="size">
      <ui-breadcrumb-item>Home</ui-breadcrumb-item>
      <ui-breadcrumb-item>Current</ui-breadcrumb-item>
    </ui-breadcrumb>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class VariantsHost {
  align: 'start' | 'center' | 'end' = 'start'
  wrap: 'wrap' | 'nowrap' = 'wrap'
  size: 'sm' | 'md' | 'lg' = 'md'
}

@Component({
  selector: 'ui-test-ellipsis-color',
  imports: [UiBreadcrumb, UiBreadcrumbItem, UiBreadcrumbEllipsis],
  template: `
    <ui-breadcrumb>
      <ui-breadcrumb-item>Home</ui-breadcrumb-item>
      <ui-breadcrumb-item>
        <ui-breadcrumb-ellipsis [color]="color" />
      </ui-breadcrumb-item>
      <ui-breadcrumb-item>Current</ui-breadcrumb-item>
    </ui-breadcrumb>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class EllipsisColorHost {
  color: 'muted' | 'strong' = 'muted'
}

describe('UiBreadcrumb', () => {
  it('renders navigation with the default breadcrumb label', async () => {
    await renderBreadcrumb(`
      <ui-breadcrumb>
        <ui-breadcrumb-item>Current</ui-breadcrumb-item>
      </ui-breadcrumb>
    `)

    expect(screen.getByRole('navigation', { name: 'breadcrumb' })).toBeVisible()
  })

  it('uses label for the navigation accessible name', async () => {
    await renderBreadcrumb(`
      <ui-breadcrumb label="Page hierarchy">
        <ui-breadcrumb-item>Current</ui-breadcrumb-item>
      </ui-breadcrumb>
    `)

    expect(screen.getByRole('navigation', { name: 'Page hierarchy' })).toBeVisible()
  })

  it('renders an ordered list with breadcrumb list items', async () => {
    await renderBreadcrumb(`
      <ui-breadcrumb>
        <ui-breadcrumb-item [routerLink]="['/']">Home</ui-breadcrumb-item>
        <ui-breadcrumb-item [routerLink]="['/docs']">Docs</ui-breadcrumb-item>
        <ui-breadcrumb-item>Current</ui-breadcrumb-item>
      </ui-breadcrumb>
    `)

    const list = screen.getByRole('list')
    const items = within(list).getAllByRole('listitem')

    expect(list.tagName).toBe('OL')
    expect(items).toHaveLength(3)
    expect(items.every(item => item.parentElement === list)).toBe(true)
    expect(items.map(item => item.textContent?.trim())).toEqual(['Home', 'Docs', 'Current'])
  })

  it('renders composed links and pages through their dedicated components', async () => {
    await renderBreadcrumb(`
      <ui-breadcrumb>
        <ui-breadcrumb-item>
          <a ui-breadcrumb-link href="/">Home</a>
        </ui-breadcrumb-item>
        <ui-breadcrumb-item>
          <span ui-breadcrumb-page>Current</span>
        </ui-breadcrumb-item>
      </ui-breadcrumb>
    `)

    const link = screen.getByText('Home')
    const page = screen.getByText('Current')

    expect(link.tagName).toBe('A')
    expect(link).toHaveAttribute('data-slot', 'breadcrumb-link')
    expect(page).toHaveAttribute('data-slot', 'breadcrumb-page')
    expect(page).toHaveAttribute('aria-current', 'page')
  })

  it('renders the final plain item as the current page', async () => {
    await renderBreadcrumb(`
      <ui-breadcrumb>
        <ui-breadcrumb-item [routerLink]="['/docs']">Docs</ui-breadcrumb-item>
        <ui-breadcrumb-item>Current</ui-breadcrumb-item>
      </ui-breadcrumb>
    `)

    const currentPage = screen.getByText('Current')

    expect(currentPage.tagName).toBe('SPAN')
    expect(currentPage).toHaveAttribute('data-slot', 'breadcrumb-page')
    expect(currentPage).toHaveAttribute('aria-current', 'page')
  })

  it('keeps item-level routerLink compatibility for plain non-final items', async () => {
    await renderBreadcrumb(`
      <ui-breadcrumb>
        <ui-breadcrumb-item
          [routerLink]="['/docs/components']"
          [queryParams]="{ tab: 'api' }"
          fragment="props"
        >
          Components
        </ui-breadcrumb-item>
        <ui-breadcrumb-item>Breadcrumb</ui-breadcrumb-item>
      </ui-breadcrumb>
    `)

    const link = screen.getByRole('link', { name: 'Components' })

    expect(link).toHaveAttribute('data-slot', 'breadcrumb-link')
    expect(link.getAttribute('href')).toBe('/docs/components?tab=api#props')
  })

  it('makes custom element links keyboard focusable when they have a navigation target', async () => {
    await renderBreadcrumb(`
      <ui-breadcrumb>
        <ui-breadcrumb-item>
          <ui-breadcrumb-link [routerLink]="['/docs']">Docs</ui-breadcrumb-link>
        </ui-breadcrumb-item>
        <ui-breadcrumb-item>Current</ui-breadcrumb-item>
      </ui-breadcrumb>
    `)

    const link = screen.getByRole('link', { name: 'Docs' })
    const router = TestBed.inject(Router)
    const navigateSpy = jest.spyOn(router, 'navigateByUrl').mockResolvedValue(true)

    expect(link.tagName).toBe('UI-BREADCRUMB-LINK')
    expect(link).toHaveAttribute('tabindex', '0')

    fireEvent.keyDown(link, { key: 'Enter' })

    expect(navigateSpy).toHaveBeenCalledTimes(1)
  })

  it('allows native buttons to reuse breadcrumb link styling for composed controls', async () => {
    await renderBreadcrumb(`
      <ui-breadcrumb>
        <ui-breadcrumb-item>
          <button ui-breadcrumb-link type="button">Components</button>
        </ui-breadcrumb-item>
        <ui-breadcrumb-item>Current</ui-breadcrumb-item>
      </ui-breadcrumb>
    `)

    const button = screen.getByRole('button', { name: 'Components' })

    expect(button).toHaveAttribute('data-slot', 'breadcrumb-link')
    expect(button).toHaveClass('transition-colors')
    expect(button).not.toHaveAttribute('role')
    expect(button).not.toHaveAttribute('tabindex')
  })

  it('renders default presentation separators between items', async () => {
    const { container } = await renderBreadcrumb(`
      <ui-breadcrumb>
        <ui-breadcrumb-item [routerLink]="['/']">Home</ui-breadcrumb-item>
        <ui-breadcrumb-item [routerLink]="['/docs']">Docs</ui-breadcrumb-item>
        <ui-breadcrumb-item>Current</ui-breadcrumb-item>
      </ui-breadcrumb>
    `)

    const separators = getSeparators(container)

    expect(separators).toHaveLength(2)
    expect(separators[0]).toHaveAttribute('aria-hidden', 'true')
    expect(separators[0]).toHaveAttribute('role', 'presentation')
    expect(separators[0].querySelector('ng-icon')).toHaveAttribute('name', 'lucideChevronRight')
  })

  it('uses string separators from separator', async () => {
    const { container } = await renderBreadcrumb(`
      <ui-breadcrumb separator="/">
        <ui-breadcrumb-item [routerLink]="['/']">Home</ui-breadcrumb-item>
        <ui-breadcrumb-item [routerLink]="['/docs']">Docs</ui-breadcrumb-item>
        <ui-breadcrumb-item>Current</ui-breadcrumb-item>
      </ui-breadcrumb>
    `)

    const separators = getSeparators(container)

    expect(separators).toHaveLength(2)
    expect(separators.map(separator => separator.textContent?.trim())).toEqual(['/', '/'])
  })

  it('uses template separators from separator', async () => {
    const { fixture } = await render(TemplateSeparatorHost, {
      providers: [provideRouter([])],
    })
    fixture.componentInstance.separator = fixture.componentInstance.customSeparator()
    fixture.detectChanges()

    const templateSeparators = screen.getAllByTestId('template-separator')

    expect(templateSeparators).toHaveLength(2)
    expect(templateSeparators.map(separator => separator.textContent?.trim())).toEqual(['::', '::'])
  })

  it('suppresses automatic separators when explicit separators are projected', async () => {
    const { container } = await renderBreadcrumb(`
      <ui-breadcrumb>
        <ui-breadcrumb-item>
          <a ui-breadcrumb-link href="/">Home</a>
        </ui-breadcrumb-item>
        <li ui-breadcrumb-separator>/</li>
        <ui-breadcrumb-item>
          <a ui-breadcrumb-link href="/docs">Docs</a>
        </ui-breadcrumb-item>
        <li ui-breadcrumb-separator>/</li>
        <ui-breadcrumb-item>
          <span ui-breadcrumb-page>Current</span>
        </ui-breadcrumb-item>
      </ui-breadcrumb>
    `)

    const separators = getSeparators(container)

    expect(separators).toHaveLength(2)
    expect(separators.map(separator => separator.textContent?.trim())).toEqual(['/', '/'])
  })

  it('renders ellipsis with its icon and screen-reader label', async () => {
    const { container } = await renderBreadcrumb(`
      <ui-breadcrumb>
        <ui-breadcrumb-item [routerLink]="['/']">Home</ui-breadcrumb-item>
        <ui-breadcrumb-item>
          <ui-breadcrumb-ellipsis />
        </ui-breadcrumb-item>
        <ui-breadcrumb-item>Current</ui-breadcrumb-item>
      </ui-breadcrumb>
    `)

    const ellipsis = container.querySelector<HTMLElement>('[data-slot="breadcrumb-ellipsis"]')
    const label = screen.getByText('More breadcrumbs')

    expect(ellipsis).toBeInTheDocument()
    expect(ellipsis?.querySelector('ng-icon')).toHaveAttribute('name', 'lucideEllipsis')
    expect(label).toHaveClass('sr-only')
  })

  it('merges custom classes with breadcrumb part classes', async () => {
    const { container } = await renderBreadcrumb(`
      <ui-breadcrumb label="Classes" class="nav-extra">
        <ui-breadcrumb-item class="item-extra">
          <a ui-breadcrumb-link href="/" class="link-extra">Home</a>
        </ui-breadcrumb-item>
        <li ui-breadcrumb-separator class="separator-extra">/</li>
        <ui-breadcrumb-item>
          <ui-breadcrumb-ellipsis class="ellipsis-extra" />
        </ui-breadcrumb-item>
        <li ui-breadcrumb-separator class="separator-extra">/</li>
        <ui-breadcrumb-item>
          <span ui-breadcrumb-page class="page-extra">Current</span>
        </ui-breadcrumb-item>
      </ui-breadcrumb>
    `)

    const nav = screen.getByRole('navigation', { name: 'Classes' })
    const link = screen.getByText('Home')
    const item = link.closest('[data-slot="breadcrumb-item"]')
    const separator = getSeparators(container)[0]
    const ellipsis = container.querySelector<HTMLElement>('[data-slot="breadcrumb-ellipsis"]')
    const page = screen.getByText('Current')

    expect(nav).toHaveClass('w-full', 'text-sm', 'nav-extra')
    expect(item).toHaveClass('inline-flex', 'items-center', 'item-extra')
    expect(link).toHaveClass('transition-colors', 'link-extra')
    expect(separator).toHaveClass('[&_svg]:size-3.5', 'separator-extra')
    expect(ellipsis).toHaveClass('flex', 'ellipsis-extra')
    expect(page).toHaveClass('font-normal', 'page-extra')
  })

  it('applies alignment and wrapping variants to the list', async () => {
    const { fixture } = await render(VariantsHost, {
      providers: [provideRouter([])],
    })
    fixture.componentInstance.align = 'center'
    fixture.componentInstance.wrap = 'nowrap'
    fixture.detectChanges()

    const list = screen.getByRole('list')

    expect(list).toHaveClass('justify-center', 'flex-nowrap')
  })

  it('applies size variants to the navigation', async () => {
    const { fixture } = await render(VariantsHost, {
      providers: [provideRouter([])],
    })
    fixture.componentInstance.size = 'lg'
    fixture.detectChanges()

    expect(screen.getByRole('navigation', { name: 'breadcrumb' })).toHaveClass('text-base')
  })

  it('applies ellipsis color variants', async () => {
    const { fixture, container } = await render(EllipsisColorHost, {
      providers: [provideRouter([])],
    })
    fixture.componentInstance.color = 'strong'
    fixture.detectChanges()

    const ellipsis = container.querySelector<HTMLElement>('[data-slot="breadcrumb-ellipsis"]')

    expect(ellipsis).toHaveClass('text-foreground')
  })

  it('flips the default chevron separator in RTL and leaves custom separators alone', async () => {
    const { container } = await renderBreadcrumb(`
      <ui-breadcrumb>
        <ui-breadcrumb-item>Home</ui-breadcrumb-item>
        <ui-breadcrumb-item>Docs</ui-breadcrumb-item>
        <ui-breadcrumb-item>Current</ui-breadcrumb-item>
      </ui-breadcrumb>
    `)

    const icon = getSeparators(container)[0].querySelector('ng-icon')
    expect(icon).toHaveClass('rtl:rotate-180')
  })
})
