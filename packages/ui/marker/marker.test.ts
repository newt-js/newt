import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { provideIcons }            from '@ng-icons/core'
import { lucideSearch }            from '@ng-icons/lucide'
import { render }                  from '@testing-library/angular'
import { screen }                  from '@testing-library/angular'
import { default as userEvent }    from '@testing-library/user-event'
// --------------------------------------------------------
import { UiMarkerImports }         from './marker.imports'

@Component({
  selector: 'ui-test-marker',
  imports: [...UiMarkerImports],
  template: `
    <ui-marker>
      <ui-marker-icon><span data-testid="icon-content">I</span></ui-marker-icon>
      <ui-marker-content>Explored 4 files</ui-marker-content>
    </ui-marker>

    <ui-marker variant="border">
      <ui-marker-content>Opened implementation notes</ui-marker-content>
    </ui-marker>

    <ui-marker variant="separator">
      <ui-marker-content>Today</ui-marker-content>
    </ui-marker>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestMarkerHost {}

@Component({
  selector: 'ui-test-marker-interactive',
  imports: [...UiMarkerImports],
  template: `
    <a ui-marker href="#pull-request">
      <ui-marker-content>View the pull request</ui-marker-content>
    </a>

    <button ui-marker type="button" (click)="clicks = clicks + 1">
      <ui-marker-content>Revert this change</ui-marker-content>
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestInteractiveMarkerHost {
  clicks = 0
}

describe('UiMarker', () => {
  it('renders the slot composition with data-slot attributes', async () => {
    await render(TestMarkerHost)

    expect(document.querySelectorAll('[data-slot="marker"]').length).toBe(3)
    expect(document.querySelector('[data-slot="marker-icon"]')).toBeInTheDocument()
    expect(document.querySelectorAll('[data-slot="marker-content"]').length).toBe(3)
    expect(screen.getByTestId('icon-content')).toBeInTheDocument()
  })

  it('defaults variant to default and reflects it on data-variant', async () => {
    await render(TestMarkerHost)

    const markers = document.querySelectorAll('[data-slot="marker"]')
    expect(markers[0].getAttribute('data-variant')).toBe('default')
    expect(markers[1].getAttribute('data-variant')).toBe('border')
    expect(markers[2].getAttribute('data-variant')).toBe('separator')
  })

  it('applies the border and separator variant classes', async () => {
    await render(TestMarkerHost)

    const markers = document.querySelectorAll('[data-slot="marker"]')
    expect(markers[0].className).not.toContain('border-b')
    expect(markers[1].className).toContain('border-b')
    expect(markers[2].className).toContain('before:flex-1')
    expect(markers[2].className).toContain('after:flex-1')
  })

  it('hides the icon slot from assistive tech', async () => {
    await render(TestMarkerHost)

    expect(document.querySelector('[data-slot="marker-icon"]')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('merges the class input last', async () => {
    const { container } = await render(
      `<ui-marker variant="border" class="text-foreground">
         <ui-marker-content class="font-medium">Done</ui-marker-content>
       </ui-marker>`,
      { imports: [...UiMarkerImports] },
    )

    const marker = container.querySelector('[data-slot="marker"]')
    expect(marker?.className).toContain('text-foreground')
    expect(marker?.className).not.toContain('text-muted-foreground')
    expect(container.querySelector('[data-slot="marker-content"]')?.className).toContain('font-medium')
  })

  it('forwards role="status" for in-progress markers', async () => {
    await render(
      `<ui-marker role="status">
         <ui-marker-content class="shimmer">Thinking...</ui-marker-content>
       </ui-marker>`,
      { imports: [...UiMarkerImports] },
    )

    expect(screen.getByRole('status')).toHaveTextContent('Thinking...')
  })

  it('renders as a link and as a button through the attribute selector', async () => {
    const { fixture } = await render(TestInteractiveMarkerHost)

    const link = screen.getByRole('link', { name: 'View the pull request' })
    expect(link.getAttribute('data-slot')).toBe('marker')
    expect(link.querySelectorAll('a').length).toBe(0)

    const button = screen.getByRole('button', { name: 'Revert this change' })
    await userEvent.click(button)
    expect(fixture.componentInstance.clicks).toBe(1)
  })

  it('wraps bare projected content in the content surface', async () => {
    const { container } = await render(`<ui-marker>Ana joined the conversation</ui-marker>`, {
      imports: [...UiMarkerImports],
    })

    const content = container.querySelector('[data-slot="marker-content"]')
    expect(content).toBeInTheDocument()
    expect(content).toHaveTextContent('Ana joined the conversation')
    expect(container.querySelectorAll('[data-slot="marker-content"]').length).toBe(1)
  })

  it('does not double-wrap when the content slot is projected', async () => {
    const { container } = await render(
      `<ui-marker><ui-marker-content class="shimmer">Thinking...</ui-marker-content></ui-marker>`,
      { imports: [...UiMarkerImports] },
    )

    const contents = container.querySelectorAll('[data-slot="marker-content"]')
    expect(contents.length).toBe(1)
    expect(contents[0].className).toContain('shimmer')
  })

  it('renders icon by name into a decorative icon slot', async () => {
    const { container } = await render(`<ui-marker icon="lucideSearch">Explored 4 files</ui-marker>`, {
      imports: [...UiMarkerImports],
      providers: [provideIcons({ lucideSearch })],
    })

    const icon = container.querySelector('[data-slot="marker-icon"]')
    expect(icon).toBeInTheDocument()
    expect(icon?.getAttribute('aria-hidden')).toBe('true')
    expect(icon?.querySelector('ng-icon')).toBeInTheDocument()
  })

  it('renders icon given as a template', async () => {
    const { container } = await render(
      `<ng-template #icon><span data-testid="tpl-icon">*</span></ng-template>
       <ui-marker [icon]="icon">Synced</ui-marker>`,
      { imports: [...UiMarkerImports] },
    )

    expect(screen.getByTestId('tpl-icon')).toBeInTheDocument()
    expect(container.querySelectorAll('[data-slot="marker-icon"]').length).toBe(1)
  })

  it('lets a projected icon win over icon', async () => {
    const { container } = await render(
      `<ui-marker icon="lucideSearch">
         <ui-marker-icon><span data-testid="projected">P</span></ui-marker-icon>
         Explored 4 files
       </ui-marker>`,
      { imports: [...UiMarkerImports], providers: [provideIcons({ lucideSearch })] },
    )

    expect(container.querySelectorAll('[data-slot="marker-icon"]').length).toBe(1)
    expect(screen.getByTestId('projected')).toBeInTheDocument()
    expect(container.querySelector('ng-icon')).not.toBeInTheDocument()
  })

  it('activates the button marker with the keyboard', async () => {
    const { fixture } = await render(TestInteractiveMarkerHost)

    await userEvent.tab()
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Revert this change' })).toHaveFocus()

    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard(' ')
    expect(fixture.componentInstance.clicks).toBe(2)
  })
})
