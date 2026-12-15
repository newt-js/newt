import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { render }                  from '@testing-library/angular'
import { screen }                  from '@testing-library/angular'
// --------------------------------------------------------
import { UiMessageImports }        from './message.imports'

@Component({
  selector: 'ui-test-message',
  imports: [...UiMessageImports],
  template: `
    <ui-message-group>
      <ui-message>
        <ui-message-avatar>AV</ui-message-avatar>
        <ui-message-content>
          <ui-message-header>Olivia</ui-message-header>
          <div>First turn</div>
        </ui-message-content>
      </ui-message>
      <ui-message align="end">
        <ui-message-avatar>ME</ui-message-avatar>
        <ui-message-content>
          <div>Second turn</div>
          <ui-message-footer>Delivered</ui-message-footer>
        </ui-message-content>
      </ui-message>
    </ui-message-group>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestMessageHost {}

@Component({
  selector: 'ui-test-message-templates',
  imports: [...UiMessageImports],
  template: `
    <ng-template #header><span data-testid="header-tpl">Olivia</span></ng-template>
    <ng-template #footer><span data-testid="footer-tpl">Read Yesterday</span></ng-template>

    <ui-message [header]="header" [footer]="footer">Shorthand turn</ui-message>

    <ui-message>
      <ui-message-content>
        <ui-message-header [header]="header" />
        <div>Composed turn</div>
        <ui-message-footer [footer]="footer" />
      </ui-message-content>
    </ui-message>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestMessageTemplatesHost {}

describe('UiMessage', () => {
  it('renders the full slot composition with data-slot attributes', async () => {
    await render(TestMessageHost)

    expect(document.querySelector('[data-slot="message-group"]')).toBeInTheDocument()
    expect(document.querySelectorAll('[data-slot="message"]').length).toBe(2)
    expect(document.querySelectorAll('[data-slot="message-avatar"]').length).toBe(2)
    expect(document.querySelectorAll('[data-slot="message-content"]').length).toBe(2)
    expect(document.querySelector('[data-slot="message-header"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="message-footer"]')).toBeInTheDocument()
    expect(screen.getByText('First turn')).toBeInTheDocument()
  })

  it('reflects the alignment on the data attribute', async () => {
    await render(TestMessageHost)

    const messages = document.querySelectorAll('[data-slot="message"]')
    expect(messages[0].getAttribute('data-align')).toBe('start')
    expect(messages[1].getAttribute('data-align')).toBe('end')
    expect(messages[1].className).toContain('data-[align=end]:flex-row-reverse')
  })

  it('keeps the reading order avatar, header, surface, footer', async () => {
    await render(TestMessageHost)

    const slots = Array.from(document.querySelectorAll('[data-slot^="message"]'))
      .map(element => element.getAttribute('data-slot'))
      .filter(slot => slot !== 'message-group' && slot !== 'message')

    expect(slots).toEqual([
      'message-avatar',
      'message-content',
      'message-header',
      'message-avatar',
      'message-content',
      'message-footer',
    ])
  })

  it('renders the footer last even when it is written before the surface', async () => {
    await render(
      `<ui-message>
         <ui-message-content>
           <ui-message-footer>Delivered</ui-message-footer>
           <div>Turn</div>
         </ui-message-content>
       </ui-message>`,
      { imports: [...UiMessageImports] },
    )

    const content = document.querySelector('[data-slot="message-content"]')
    expect(content?.lastElementChild?.getAttribute('data-slot')).toBe('message-footer')
  })

  it('projects the avatar before the content whatever the template order', async () => {
    await render(
      `<ui-message>
         <ui-message-content>Turn</ui-message-content>
         <ui-message-avatar>AV</ui-message-avatar>
       </ui-message>`,
      { imports: [...UiMessageImports] },
    )

    const message = document.querySelector('[data-slot="message"]')
    expect(message?.firstElementChild?.getAttribute('data-slot')).toBe('message-avatar')
  })

  it('lifts the avatar off the footer line', async () => {
    await render(TestMessageHost)

    const avatars = document.querySelectorAll('[data-slot="message-avatar"]')
    expect(avatars[1].className).toContain('group-has-data-[slot=message-footer]/message:-translate-y-8')
    expect(avatars[1].className).toContain('self-end')
  })

  it('follows the message side on the footer', async () => {
    await render(TestMessageHost)

    const footer = document.querySelector('[data-slot="message-footer"]')
    expect(footer?.className).toContain('group-data-[align=end]/message:justify-end')
  })

  it('merges the class input last', async () => {
    await render('<ui-message class="gap-6">Turn</ui-message>', { imports: [...UiMessageImports] })

    const message = document.querySelector('[data-slot="message"]')
    expect(message?.className).toContain('gap-6')
    expect(message?.className).not.toContain('gap-2')
  })
})

describe('UiMessage shorthand', () => {
  it('builds the whole turn from inputs', async () => {
    await render(
      `<ui-message src="/avatar.png" alt="@olivia" variant="muted" header="Olivia" footer="Delivered">
         How can I help you today?
       </ui-message>`,
      { imports: [...UiMessageImports] },
    )

    expect(document.querySelector('[data-slot="message-avatar"] [data-slot="avatar"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="message-content"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="message-header"]')).toHaveTextContent('Olivia')
    expect(document.querySelector('[data-slot="message-footer"]')).toHaveTextContent('Delivered')
    expect(document.querySelector('[data-slot="bubble"]')?.getAttribute('data-variant')).toBe('muted')
    expect(document.querySelector('[data-slot="bubble-content"]')).toHaveTextContent('How can I help you today?')
  })

  it('renders the shorthand avatar from initials alone', async () => {
    await render('<ui-message fallback="OL">Turn</ui-message>', { imports: [...UiMessageImports] })

    expect(document.querySelector('[data-slot="message-avatar"]')).toHaveTextContent('OL')
  })

  it('renders no avatar slot without an image or initials', async () => {
    await render('<ui-message>Turn</ui-message>', { imports: [...UiMessageImports] })

    expect(document.querySelector('[data-slot="message-avatar"]')).not.toBeInTheDocument()
  })

  it('lets a projected avatar win over the shorthand', async () => {
    await render('<ui-message fallback="OL"><ui-message-avatar>AV</ui-message-avatar>Turn</ui-message>', {
      imports: [...UiMessageImports],
    })

    const avatars = document.querySelectorAll('[data-slot="message-avatar"]')
    expect(avatars.length).toBe(1)
    expect(avatars[0]).toHaveTextContent('AV')
  })

  it('drops the surface shorthand once the content is projected', async () => {
    await render(
      `<ui-message header="Olivia" footer="Delivered" variant="muted">
         <ui-message-content><div>Turn</div></ui-message-content>
       </ui-message>`,
      { imports: [...UiMessageImports] },
    )

    expect(document.querySelectorAll('[data-slot="message-content"]').length).toBe(1)
    expect(document.querySelector('[data-slot="bubble"]')).not.toBeInTheDocument()
    expect(document.querySelector('[data-slot="message-header"]')).not.toBeInTheDocument()
    expect(document.querySelector('[data-slot="message-footer"]')).not.toBeInTheDocument()
  })

  it('lifts the shorthand avatar off the footer line', async () => {
    await render('<ui-message fallback="OL" footer="Delivered">Turn</ui-message>', {
      imports: [...UiMessageImports],
    })

    const message = document.querySelector('[data-slot="message"]')
    expect(message?.querySelector('[data-slot="message-footer"]')).toBeInTheDocument()
    expect(message?.querySelector('[data-slot="message-avatar"]')?.className).toContain(
      'group-has-data-[slot=message-footer]/message:-translate-y-8',
    )
  })

  it('accepts header and footer content on the sub-components too', async () => {
    await render(
      `<ui-message>
         <ui-message-content>
           <ui-message-header header="Olivia" />
           <div>Turn</div>
           <ui-message-footer footer="Delivered" />
         </ui-message-content>
       </ui-message>`,
      { imports: [...UiMessageImports] },
    )

    expect(document.querySelector('[data-slot="message-header"]')).toHaveTextContent('Olivia')
    expect(document.querySelector('[data-slot="message-footer"]')).toHaveTextContent('Delivered')
  })

  it('renders a TemplateRef header and footer on the root and on the slots', async () => {
    await render(TestMessageTemplatesHost)

    const headers = document.querySelectorAll('[data-slot="message-header"]')
    const footers = document.querySelectorAll('[data-slot="message-footer"]')

    expect(headers.length).toBe(2)
    expect(footers.length).toBe(2)
    expect(document.querySelectorAll('[data-testid="header-tpl"]').length).toBe(2)
    expect(document.querySelectorAll('[data-testid="footer-tpl"]').length).toBe(2)
    headers.forEach(header => expect(header).toHaveTextContent('Olivia'))
    footers.forEach(footer => expect(footer).toHaveTextContent('Read Yesterday'))
  })
})
