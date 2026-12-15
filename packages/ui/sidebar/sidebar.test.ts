import { BreakpointObserver }        from '@angular/cdk/layout'
import { ChangeDetectionStrategy }   from '@angular/core'
import { Component }                 from '@angular/core'
import { signal }                    from '@angular/core'
import { render }                    from '@testing-library/angular'
import { screen }                    from '@testing-library/angular'
import { default as userEvent }      from '@testing-library/user-event'
import { BehaviorSubject }           from 'rxjs'
// --------------------------------------------------------
import { UI_SIDEBAR_WIDTH }          from './sidebar.constants'
import { UI_SIDEBAR_WIDTH_ICON }     from './sidebar.constants'
import { UiSidebarImports }          from './sidebar.imports'
import type { UiSidebarCollapsible } from './sidebar.variants'

const matches = new BehaviorSubject({ matches: false, breakpoints: {} })

const breakpointObserverMock = {
  observe: () => matches.asObservable(),
  isMatched: () => matches.value.matches,
}

@Component({
  selector: 'ui-test-sidebar',
  imports: [UiSidebarImports],
  template: `
    <ui-sidebar-provider [defaultOpen]="defaultOpen()" [open]="controlledOpen()" (openChange)="onOpenChange($event)">
      <ui-sidebar [side]="side()" [variant]="variant()" [collapsible]="collapsible()">
        <div ui-sidebar-header>Header</div>

        <ui-sidebar-content>
          <div ui-sidebar-group>
            <ul ui-sidebar-menu>
              <li ui-sidebar-menu-item>
                <button ui-sidebar-menu-button [active]="active()" tooltip="Home">Home</button>
              </li>
            </ul>
          </div>
        </ui-sidebar-content>

        <button ui-sidebar-rail aria-label="Toggle Sidebar"></button>
      </ui-sidebar>

      <main ui-sidebar-inset>
        <button ui-sidebar-trigger aria-label="Toggle Sidebar"></button>
      </main>
    </ui-sidebar-provider>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestHostComponent {
  readonly defaultOpen = signal(true)
  readonly controlledOpen = signal<boolean | undefined>(undefined)
  readonly side = signal<'left' | 'right'>('left')
  readonly variant = signal<'sidebar' | 'floating' | 'inset'>('sidebar')
  readonly collapsible = signal<UiSidebarCollapsible>('offcanvas')
  readonly active = signal(false)
  readonly changes: boolean[] = []

  onOpenChange(open: boolean): void {
    this.changes.push(open)
  }
}

@Component({
  selector: 'ui-test-sidebar-closed',
  imports: [UiSidebarImports],
  template: `
    <ui-sidebar-provider [defaultOpen]="false">
      <ui-sidebar>
        <ui-sidebar-content>Content</ui-sidebar-content>
      </ui-sidebar>
    </ui-sidebar-provider>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ClosedByDefaultHostComponent {}

const setup = async () => {
  const view = await render(TestHostComponent, {
    providers: [{ provide: BreakpointObserver, useValue: breakpointObserverMock }],
  })

  const query = (selector: string) => view.container.querySelector<HTMLElement>(selector) as HTMLElement

  return {
    ...view,
    query,
    wrapper: query('[data-slot="sidebar-wrapper"]'),
    sidebar: query('[data-slot="sidebar"]'),
    // The rail also has the "Toggle Sidebar" accessible name.
    trigger: query('[data-slot="sidebar-trigger"]'),
  }
}

describe('UiSidebarProvider', () => {
  beforeEach(() => {
    matches.next({ matches: false, breakpoints: {} })
    document.cookie = 'sidebar_state=; path=/; max-age=0'
  })

  it('renders the wrapper with the sidebar width variables inline', async () => {
    const { wrapper } = await setup()

    expect(wrapper).toBeInTheDocument()
    expect(wrapper.style.getPropertyValue('--sidebar-width')).toBe(UI_SIDEBAR_WIDTH)
    expect(wrapper.style.getPropertyValue('--sidebar-width-icon')).toBe(UI_SIDEBAR_WIDTH_ICON)
  })

  it('starts collapsed when defaultOpen is false', async () => {
    const view = await render(ClosedByDefaultHostComponent, {
      providers: [{ provide: BreakpointObserver, useValue: breakpointObserverMock }],
    })
    const sidebar = view.container.querySelector('[data-slot="sidebar"]') as HTMLElement

    expect(sidebar).toHaveAttribute('data-state', 'collapsed')
  })

  it('toggles data-state through the trigger', async () => {
    const { sidebar, trigger } = await setup()

    expect(sidebar).toHaveAttribute('data-state', 'expanded')

    await userEvent.click(trigger)

    expect(sidebar).toHaveAttribute('data-state', 'collapsed')
    expect(sidebar).toHaveAttribute('data-collapsible', 'offcanvas')
  })

  it('toggles with Ctrl+B', async () => {
    const { sidebar } = await setup()

    await userEvent.keyboard('{Control>}b{/Control}')

    expect(sidebar).toHaveAttribute('data-state', 'collapsed')
  })

  it('emits openChange without touching internal state while controlled', async () => {
    const { fixture, sidebar, trigger } = await setup()

    fixture.componentInstance.controlledOpen.set(true)
    fixture.detectChanges()

    await userEvent.click(trigger)

    expect(fixture.componentInstance.changes).toEqual([false])
    expect(sidebar).toHaveAttribute('data-state', 'expanded')
  })
})

describe('UiSidebar', () => {
  beforeEach(() => {
    matches.next({ matches: false, breakpoints: {} })
    document.cookie = 'sidebar_state=; path=/; max-age=0'
  })

  it('applies data-side, data-variant and data-collapsible', async () => {
    const { fixture, sidebar, trigger } = await setup()

    fixture.componentInstance.side.set('right')
    fixture.componentInstance.variant.set('inset')
    fixture.detectChanges()

    expect(sidebar).toHaveAttribute('data-side', 'right')
    expect(sidebar).toHaveAttribute('data-variant', 'inset')
    // Empty while expanded: every group-data-[collapsible=…] class depends on this.
    expect(sidebar).toHaveAttribute('data-collapsible', '')

    await userEvent.click(trigger)

    expect(sidebar).toHaveAttribute('data-collapsible', 'offcanvas')
  })

  it('renders neither gap nor container when collapsible is none', async () => {
    const { fixture, query } = await setup()

    fixture.componentInstance.collapsible.set('none')
    fixture.detectChanges()

    expect(query('[data-slot="sidebar-gap"]')).toBeNull()
    expect(query('[data-slot="sidebar-container"]')).toBeNull()
    expect(screen.getByText('Header')).toBeVisible()
  })

  it('renders the mobile drawer with a focus trap when the viewport is mobile', async () => {
    matches.next({ matches: true, breakpoints: {} })

    const { fixture, query, trigger } = await setup()

    // The drawer stays mounted so it can animate out; `inert` is what closes it off.
    const drawer = query('[data-mobile="true"]')
    expect(drawer).toHaveAttribute('data-state', 'closed')
    expect(drawer).toHaveAttribute('inert', '')

    await userEvent.click(trigger)
    fixture.detectChanges()

    expect(drawer).toHaveAttribute('data-state', 'open')
    expect(drawer).not.toHaveAttribute('inert')
    expect(drawer).toHaveAttribute('role', 'dialog')
    expect(drawer).toHaveAttribute('aria-modal', 'true')
    expect(query('[data-slot="sidebar-backdrop"]')).toHaveAttribute('data-state', 'open')
  })

  it('closes the mobile drawer on Escape', async () => {
    matches.next({ matches: true, breakpoints: {} })

    const { fixture, query, trigger } = await setup()

    await userEvent.click(trigger)
    fixture.detectChanges()
    expect(query('[data-mobile="true"]')).toHaveAttribute('data-state', 'open')

    await userEvent.keyboard('{Escape}')
    fixture.detectChanges()

    expect(query('[data-mobile="true"]')).toHaveAttribute('data-state', 'closed')
  })
})

describe('UiSidebarMenuButton', () => {
  beforeEach(() => {
    matches.next({ matches: false, breakpoints: {} })
    document.cookie = 'sidebar_state=; path=/; max-age=0'
  })

  it('reflects active through data-active', async () => {
    const { fixture, query } = await setup()

    expect(query('[data-slot="sidebar-menu-button"]')).toHaveAttribute('data-active', 'false')

    fixture.componentInstance.active.set(true)
    fixture.detectChanges()

    expect(query('[data-slot="sidebar-menu-button"]')).toHaveAttribute('data-active', 'true')
  })

  it('shows the tooltip only while collapsed on desktop', async () => {
    const { trigger } = await setup()

    const button = screen.getByRole('button', { name: 'Home' })

    await userEvent.hover(button)
    expect(document.querySelector('[data-slot="tooltip-content"]')).toBeNull()

    await userEvent.unhover(button)
    await userEvent.click(trigger)
    await userEvent.hover(button)

    expect(document.querySelector('[data-slot="tooltip-content"]')).toBeInTheDocument()

    await userEvent.unhover(button)

    expect(document.querySelector('[data-slot="tooltip-content"]')).toBeNull()
  })
})
