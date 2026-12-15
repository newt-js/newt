import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { signal }                  from '@angular/core'
import { render }                  from '@testing-library/angular'
import { screen }                  from '@testing-library/angular'
import { waitFor }                 from '@testing-library/angular'
import { default as userEvent }    from '@testing-library/user-event'
// --------------------------------------------------------
import { UiTraceImports }          from './trace.imports'

@Component({
  selector: 'ui-test-trace',
  imports: [...UiTraceImports],
  template: `
    <ui-trace data-testid="root">
      <ui-trace-line data-testid="line">
        <ui-trace-icon data-testid="icon"><svg></svg></ui-trace-icon>
        <ui-trace-title data-testid="title">Ran pnpm install</ui-trace-title>
        <ui-trace-description data-testid="description">12s</ui-trace-description>
      </ui-trace-line>
    </ui-trace>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestTraceHost {}

@Component({
  selector: 'ui-test-trace-status',
  imports: [...UiTraceImports],
  template: `
    <ui-trace>
      <ui-trace-line data-testid="none"><ui-trace-title>Ran build</ui-trace-title></ui-trace-line>
      <ui-trace-line status="running" data-testid="running"><ui-trace-title>Running build</ui-trace-title></ui-trace-line>
      <ui-trace-line status="error" data-testid="error">
        <ui-trace-title>Failed to run build</ui-trace-title>
      </ui-trace-line>
      <ui-trace-line status="pending" data-testid="pending"><ui-trace-title>Run build</ui-trace-title></ui-trace-line>
    </ui-trace>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestTraceStatusHost {}

@Component({
  selector: 'ui-test-trace-attributes',
  imports: [...UiTraceImports],
  template: `
    <div ui-trace data-testid="root">
      <span ui-trace-line data-testid="line">
        <span ui-trace-icon></span>
        <span ui-trace-title>Attribute title</span>
        <span ui-trace-description>3 files</span>
      </span>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestTraceAttributeHost {}

@Component({
  selector: 'ui-test-trace-collapsible',
  imports: [...UiTraceImports],
  template: `
    <ui-trace>
      <ui-trace-collapsible [(open)]="open" data-testid="collapsible">
        <ui-trace-collapsible-trigger>
          <ui-trace-line><ui-trace-title>Ran pnpm build</ui-trace-title></ui-trace-line>
        </ui-trace-collapsible-trigger>
        <ui-trace-collapsible-content [keepMounted]="keepMounted()">
          <span data-testid="detail">build output</span>
        </ui-trace-collapsible-content>
      </ui-trace-collapsible>
    </ui-trace>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestTraceCollapsibleHost {
  open = false
  readonly keepMounted = signal(false)
}

@Component({
  selector: 'ui-test-trace-nested',
  imports: [...UiTraceImports],
  template: `
    <ui-trace>
      <ui-trace-collapsible [(open)]="outerOpen">
        <ui-trace-collapsible-trigger>
          <ui-trace-line><ui-trace-title>Outer</ui-trace-title></ui-trace-line>
        </ui-trace-collapsible-trigger>
        <ui-trace-collapsible-content keepMounted>
          <ui-trace-collapsible [(open)]="innerOpen">
            <ui-trace-collapsible-trigger>
              <ui-trace-line><ui-trace-title>Inner</ui-trace-title></ui-trace-line>
            </ui-trace-collapsible-trigger>
            <ui-trace-collapsible-content keepMounted>
              <span>inner detail</span>
            </ui-trace-collapsible-content>
          </ui-trace-collapsible>
        </ui-trace-collapsible-content>
      </ui-trace-collapsible>
    </ui-trace>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestTraceNestedHost {
  outerOpen = false
  innerOpen = false
}

@Component({
  selector: 'ui-test-trace-wrapped',
  imports: [...UiTraceImports],
  template: `
    <ui-trace>
      <a href="#docs" data-testid="link">
        <ui-trace-line>
          <ui-trace-title>
            Install Angular
            <span class="sr-only">(opens in a new tab)</span>
          </ui-trace-title>
          <ui-trace-icon><svg></svg></ui-trace-icon>
        </ui-trace-line>
      </a>
      <button type="button" data-testid="action" (click)="clicks = clicks + 1">
        <ui-trace-line><ui-trace-title>Open the diff</ui-trace-title></ui-trace-line>
      </button>
    </ui-trace>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestTraceWrappedHost {
  clicks = 0
}

describe('UiTrace', () => {
  describe('basic rendering', () => {
    it('renders the slot composition with data-slot attributes', async () => {
      await render(TestTraceHost)

      expect(screen.getByTestId('root')).toHaveAttribute('data-slot', 'trace')
      expect(screen.getByTestId('line')).toHaveAttribute('data-slot', 'trace-line')
      expect(screen.getByTestId('icon')).toHaveAttribute('data-slot', 'trace-icon')
      expect(screen.getByTestId('title')).toHaveAttribute('data-slot', 'trace-title')
      expect(screen.getByTestId('description')).toHaveAttribute('data-slot', 'trace-description')
    })

    it('supports the attribute selectors on any element', async () => {
      await render(TestTraceAttributeHost)

      expect(screen.getByTestId('root')).toHaveAttribute('data-slot', 'trace')
      expect(screen.getByTestId('line')).toHaveAttribute('data-slot', 'trace-line')
      expect(screen.getByText('Attribute title')).toHaveAttribute('data-slot', 'trace-title')
      expect(screen.getByText('3 files')).toHaveAttribute('data-slot', 'trace-description')
    })

    it('stacks rows in a column and truncates only the title', async () => {
      await render(TestTraceHost)

      expect(screen.getByTestId('root')).toHaveClass('flex', 'flex-col')
      expect(screen.getByTestId('title')).toHaveClass('truncate', 'min-w-0')
      expect(screen.getByTestId('description')).not.toHaveClass('truncate')
      expect(screen.getByTestId('description')).toHaveClass('shrink-0', 'tabular-nums')
    })

    it('merges the class input last so it wins over the defaults', async () => {
      await render(
        `<ui-trace class="gap-6"><ui-trace-line class="text-lg" data-testid="line"><ui-trace-title class="font-bold" data-testid="title">T</ui-trace-title></ui-trace-line></ui-trace>`,
        { imports: [...UiTraceImports] },
      )

      expect(document.querySelector('[data-slot="trace"]')).toHaveClass('gap-6')
      expect(document.querySelector('[data-slot="trace"]')).not.toHaveClass('gap-2')
      expect(screen.getByTestId('line')).toHaveClass('text-lg')
      expect(screen.getByTestId('line')).not.toHaveClass('text-sm')
      expect(screen.getByTestId('title')).toHaveClass('font-bold', 'truncate')
    })
  })

  describe('status', () => {
    it('has no status by default', async () => {
      await render(TestTraceStatusHost)

      expect(screen.getByTestId('none')).not.toHaveAttribute('data-status')
    })

    it('reflects status on data-status', async () => {
      await render(TestTraceStatusHost)

      expect(screen.getByTestId('running')).toHaveAttribute('data-status', 'running')
      expect(screen.getByTestId('error')).toHaveAttribute('data-status', 'error')
      expect(screen.getByTestId('pending')).toHaveAttribute('data-status', 'pending')
    })

    it('shimmers the title only while running', async () => {
      await render(TestTraceStatusHost)

      expect(screen.getByTestId('running').className).toContain('*:data-[slot=trace-title]:shimmer')
      expect(screen.getByTestId('none').className).not.toContain('shimmer')
      expect(screen.getByTestId('error').className).not.toContain('shimmer')
      expect(screen.getByTestId('pending').className).not.toContain('shimmer')
    })

    it('opts the title out of the shimmer for reduced motion', async () => {
      await render(TestTraceHost)

      expect(screen.getByTestId('title')).toHaveClass('motion-reduce:shimmer-none')
    })

    it('colours an error destructive and dims a pending row', async () => {
      await render(TestTraceStatusHost)

      expect(screen.getByTestId('error')).toHaveClass('text-destructive')
      expect(screen.getByTestId('error')).not.toHaveClass('text-muted-foreground')
      expect(screen.getByTestId('pending')).toHaveClass('opacity-60')
      expect(screen.getByTestId('none')).toHaveClass('text-muted-foreground')
    })
  })

  describe('accessibility', () => {
    it('hides the icon from assistive tech and keeps the title as the name', async () => {
      await render(TestTraceHost)

      expect(screen.getByTestId('icon')).toHaveAttribute('aria-hidden', 'true')
      expect(screen.getByTestId('title')).not.toHaveAttribute('aria-hidden')
      expect(screen.getByText('Ran pnpm install')).toBeVisible()
    })

    it('is plain text: no role and not a tab stop', async () => {
      await render(TestTraceHost)

      const line = screen.getByTestId('line')
      expect(line).not.toHaveAttribute('role')
      expect(line).not.toHaveAttribute('tabindex')
      expect(screen.queryByRole('button')).not.toBeInTheDocument()
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    })

    it('names a link by its title, including the sr-only hint', async () => {
      await render(TestTraceWrappedHost)

      expect(screen.getByRole('link', { name: 'Install Angular (opens in a new tab)' })).toBeInTheDocument()
    })

    it('does not nest interactive elements when wrapped in a link or button', async () => {
      await render(TestTraceWrappedHost)

      for (const wrapper of [screen.getByTestId('link'), screen.getByTestId('action')]) {
        expect(wrapper.querySelector('a, button, input, select, textarea, [tabindex]')).toBeNull()
      }
    })

    it('lets the wrapper provide the behaviour', async () => {
      const user = userEvent.setup()
      const { fixture } = await render(TestTraceWrappedHost)

      await user.click(screen.getByRole('button', { name: 'Open the diff' }))
      expect(fixture.componentInstance.clicks).toBe(1)
    })
  })

  describe('collapsible', () => {
    it('renders a real button with aria-expanded, closed by default', async () => {
      await render(TestTraceCollapsibleHost)

      const trigger = screen.getByRole('button', { name: 'Ran pnpm build' })
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
      expect(trigger).toHaveAttribute('type', 'button')
      expect(trigger).toHaveAttribute('aria-controls')
    })

    it('does not nest a button in a button', async () => {
      await render(TestTraceCollapsibleHost)

      expect(screen.getAllByRole('button')).toHaveLength(1)
      expect(screen.getByRole('button').querySelector('button')).toBeNull()
    })

    it('hides the chevron from assistive tech and keeps the line text as the name', async () => {
      await render(TestTraceCollapsibleHost)

      const trigger = screen.getByRole('button')
      const icons = trigger.querySelectorAll('[data-slot="trace-icon"]')
      expect(icons).toHaveLength(1)
      expect(icons[0]).toHaveAttribute('aria-hidden', 'true')
      expect(trigger).toHaveAccessibleName('Ran pnpm build')
    })

    it('toggles on click and two-way binds open', async () => {
      const user = userEvent.setup()
      const { fixture } = await render(TestTraceCollapsibleHost)
      const trigger = screen.getByRole('button')

      await user.click(trigger)
      expect(trigger).toHaveAttribute('aria-expanded', 'true')
      expect(fixture.componentInstance.open).toBe(true)
      expect(screen.getByTestId('detail')).toBeInTheDocument()

      await user.click(trigger)
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
      expect(fixture.componentInstance.open).toBe(false)
    })

    it('toggles from the keyboard with Enter and Space', async () => {
      const user = userEvent.setup()
      await render(TestTraceCollapsibleHost)
      const trigger = screen.getByRole('button')

      await user.tab()
      expect(trigger).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(trigger).toHaveAttribute('aria-expanded', 'true')
      await user.keyboard(' ')
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
    })

    it('opens from the open input', async () => {
      await render(
        `<ui-trace-collapsible open><ui-trace-collapsible-trigger><ui-trace-line><ui-trace-title>T</ui-trace-title></ui-trace-line></ui-trace-collapsible-trigger><ui-trace-collapsible-content><span data-testid="detail">d</span></ui-trace-collapsible-content></ui-trace-collapsible>`,
        { imports: [...UiTraceImports] },
      )

      expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'true')
      expect(screen.getByTestId('detail')).toBeInTheDocument()
    })

    it('points aria-controls at the content panel', async () => {
      await render(TestTraceCollapsibleHost)

      const controls = screen.getByRole('button').getAttribute('aria-controls')
      expect(controls).toBeTruthy()
      expect(document.getElementById(controls ?? '')).toHaveAttribute('data-slot', 'collapsible-content')
    })

    it('exposes the open state on the trigger and the content', async () => {
      const user = userEvent.setup()
      await render(TestTraceCollapsibleHost)
      const trigger = screen.getByRole('button')
      const panel = document.querySelector('[data-slot="collapsible-content"]')

      expect(trigger).toHaveAttribute('data-state', 'closed')
      expect(panel).toHaveAttribute('data-state', 'closed')
      await user.click(trigger)
      expect(trigger).toHaveAttribute('data-state', 'open')
      expect(panel).toHaveAttribute('data-state', 'open')
    })

    it('rotates the chevron when expanded and mirrors it in RTL', async () => {
      await render(TestTraceCollapsibleHost)

      const chevron = screen.getByRole('button').querySelector('ng-icon')
      expect(chevron?.className).toContain('group-aria-expanded/trace-collapsible-trigger:rotate-90')
      expect(chevron?.className).toContain('rtl:-scale-x-100')
    })

    it('mutes the detail text', async () => {
      await render(TestTraceCollapsibleHost)

      expect(document.querySelector('[data-slot="trace-collapsible-content-inner"]')).toHaveClass(
        'text-muted-foreground',
      )
    })

    it('applies the class input to the trigger button', async () => {
      await render(
        `<ui-trace-collapsible><ui-trace-collapsible-trigger class="text-foreground"><ui-trace-line><ui-trace-title>T</ui-trace-title></ui-trace-line></ui-trace-collapsible-trigger></ui-trace-collapsible>`,
        { imports: [...UiTraceImports] },
      )

      expect(screen.getByRole('button')).toHaveClass('text-foreground')
      expect(screen.getByRole('button')).not.toHaveClass('text-muted-foreground')
    })

    it('turns the trigger destructive when its line failed', async () => {
      await render(
        `<ui-trace-collapsible><ui-trace-collapsible-trigger><ui-trace-line status="error"><ui-trace-title>Failed</ui-trace-title></ui-trace-line></ui-trace-collapsible-trigger></ui-trace-collapsible>`,
        { imports: [...UiTraceImports] },
      )

      expect(screen.getByRole('button').className).toContain('has-[[data-status=error]]:text-destructive')
    })
  })

  describe('keepMounted', () => {
    const realGetComputedStyle = window.getComputedStyle.bind(window)

    /** happy-dom resolves no transition styles, so the collapse panel is given one explicitly. */
    const mockTransition = (duration: string, delay = '0s'): void => {
      jest.spyOn(window, 'getComputedStyle').mockImplementation(element => {
        const style = realGetComputedStyle(element)
        return element.getAttribute('data-slot') === 'collapsible-content'
          ? ({ transitionDuration: duration, transitionDelay: delay } as CSSStyleDeclaration)
          : style
      })
    }

    afterEach(() => jest.restoreAllMocks())

    const closeTransition = (): void => {
      const panel = document.querySelector('[data-slot="collapsible-content"]')
      const event = new Event('transitionend')
      Object.defineProperty(event, 'propertyName', { value: 'grid-template-rows' })
      panel?.dispatchEvent(event)
    }

    it('keeps closed content out of the DOM by default', async () => {
      await render(TestTraceCollapsibleHost)

      expect(screen.queryByTestId('detail')).not.toBeInTheDocument()
    })

    it('keeps closed content in the DOM with keepMounted', async () => {
      const { fixture } = await render(TestTraceCollapsibleHost)
      fixture.componentInstance.keepMounted.set(true)
      fixture.detectChanges()

      expect(screen.getByTestId('detail')).toBeInTheDocument()
      expect(screen.getByRole('button')).toHaveAttribute('aria-expanded', 'false')
    })

    it('removes the content only after the close transition ends', async () => {
      mockTransition('10s')
      const user = userEvent.setup()
      const { fixture } = await render(TestTraceCollapsibleHost)
      await user.click(screen.getByRole('button'))
      expect(screen.getByTestId('detail')).toBeInTheDocument()

      await user.click(screen.getByRole('button'))
      expect(screen.getByTestId('detail')).toBeInTheDocument()

      closeTransition()
      fixture.detectChanges()
      expect(screen.queryByTestId('detail')).not.toBeInTheDocument()
    })

    it('ignores a transition that ends while the row is open', async () => {
      mockTransition('10s')
      const user = userEvent.setup()
      const { fixture } = await render(TestTraceCollapsibleHost)
      await user.click(screen.getByRole('button'))

      closeTransition()
      fixture.detectChanges()
      expect(screen.getByTestId('detail')).toBeInTheDocument()
    })

    it('removes the content on a timer when no transition ever ends', async () => {
      mockTransition('20ms', '10ms')
      const user = userEvent.setup()
      await render(TestTraceCollapsibleHost)
      await user.click(screen.getByRole('button'))
      await user.click(screen.getByRole('button'))
      expect(screen.getByTestId('detail')).toBeInTheDocument()

      await waitFor(() => expect(screen.queryByTestId('detail')).not.toBeInTheDocument())
    })

    it('removes the content right away when the collapse does not animate', async () => {
      mockTransition('0s')
      const user = userEvent.setup()
      await render(TestTraceCollapsibleHost)
      await user.click(screen.getByRole('button'))
      await user.click(screen.getByRole('button'))

      expect(screen.queryByTestId('detail')).not.toBeInTheDocument()
    })

    it('keeps the content when the row reopens before the collapse settles', async () => {
      mockTransition('20ms')
      const user = userEvent.setup()
      await render(TestTraceCollapsibleHost)
      const trigger = screen.getByRole('button')
      await user.click(trigger)
      await user.click(trigger)
      await user.click(trigger)

      await new Promise(resolve => setTimeout(resolve, 150))
      expect(trigger).toHaveAttribute('aria-expanded', 'true')
      expect(screen.getByTestId('detail')).toBeInTheDocument()
    })

    it('keeps nested rows open while an outer row is closed', async () => {
      const user = userEvent.setup()
      const { fixture } = await render(TestTraceNestedHost)
      const [outer, inner] = screen.getAllByRole('button')

      await user.click(outer)
      await user.click(inner)
      expect(fixture.componentInstance.innerOpen).toBe(true)

      await user.click(outer)
      expect(outer).toHaveAttribute('aria-expanded', 'false')
      expect(screen.getByText('inner detail')).toBeInTheDocument()
      expect(inner).toHaveAttribute('aria-expanded', 'true')

      await user.click(outer)
      expect(inner).toHaveAttribute('aria-expanded', 'true')
      expect(fixture.componentInstance.innerOpen).toBe(true)
    })
  })
})
