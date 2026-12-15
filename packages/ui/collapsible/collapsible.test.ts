import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { signal }                  from '@angular/core'
import { render }                  from '@testing-library/angular'
import { screen }                  from '@testing-library/angular'
import { default as userEvent }    from '@testing-library/user-event'
// --------------------------------------------------------
import { UiCollapsibleImports }    from './collapsible.imports'

@Component({
  selector: 'ui-test-collapsible',
  imports: [UiCollapsibleImports],
  template: `
    <ui-collapsible [open]="open()" [disabled]="disabled()" (openChange)="onOpenChange($event)">
      <button ui-collapsible-trigger>Toggle</button>

      <ui-collapsible-content>
        <span>Panel content</span>
      </ui-collapsible-content>
    </ui-collapsible>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestHostComponent {
  readonly open = signal(false)
  readonly disabled = signal(false)
  readonly changes: boolean[] = []

  onOpenChange(open: boolean): void {
    this.changes.push(open)
  }
}

const setup = async () => {
  const view = await render(TestHostComponent)
  const trigger = screen.getByRole('button', { name: 'Toggle' })
  const content = view.container.querySelector<HTMLElement>('[data-slot="collapsible-content"]')
  const root = view.container.querySelector<HTMLElement>('[data-slot="collapsible"]')

  return { ...view, trigger, content: content as HTMLElement, root: root as HTMLElement }
}

describe('UiCollapsible', () => {
  it('creates successfully and starts closed', async () => {
    const { root, content, trigger } = await setup()

    expect(root).toHaveAttribute('data-state', 'closed')
    expect(content).toHaveAttribute('data-state', 'closed')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('opens on click', async () => {
    const { root, content, trigger } = await setup()

    await userEvent.click(trigger)

    expect(root).toHaveAttribute('data-state', 'open')
    expect(content).toHaveAttribute('data-state', 'open')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
  })

  it('closes on the second click', async () => {
    const { root, trigger } = await setup()

    await userEvent.click(trigger)
    await userEvent.click(trigger)

    expect(root).toHaveAttribute('data-state', 'closed')
  })

  it('emits openChange on every toggle', async () => {
    const { fixture, trigger } = await setup()

    await userEvent.click(trigger)
    await userEvent.click(trigger)

    expect(fixture.componentInstance.changes).toEqual([true, false])
  })

  it('does not toggle when disabled', async () => {
    const { fixture, root, trigger } = await setup()

    fixture.componentInstance.disabled.set(true)
    fixture.detectChanges()

    expect(trigger).toBeDisabled()
    expect(root).toHaveAttribute('data-disabled', '')

    trigger.click()
    fixture.detectChanges()

    expect(root).toHaveAttribute('data-state', 'closed')
    expect(fixture.componentInstance.changes).toEqual([])
  })

  it('follows the open input', async () => {
    const { fixture, root } = await setup()

    fixture.componentInstance.open.set(true)
    fixture.detectChanges()

    expect(root).toHaveAttribute('data-state', 'open')
  })

  it('wires aria-controls to the content id', async () => {
    const { content, trigger } = await setup()

    expect(trigger.getAttribute('aria-controls')).toBe(content.id)
    expect(content.id).toBeTruthy()
  })
})
