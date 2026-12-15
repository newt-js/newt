import { ChangeDetectionStrategy } from '@angular/core'
import { Component }               from '@angular/core'
import { render }                  from '@testing-library/angular'
import { screen }                  from '@testing-library/angular'
// --------------------------------------------------------
import { UiItemImports }           from './item.imports'

@Component({
  selector: 'ui-test-item',
  imports: [...UiItemImports],
  template: `
    <ui-item-group>
      <ui-item variant="outline">
        <ui-item-media variant="icon">
          <span data-testid="media-content">M</span>
        </ui-item-media>
        <ui-item-content>
          <ui-item-title>Title</ui-item-title>
          <ui-item-description>Description</ui-item-description>
        </ui-item-content>
        <ui-item-actions>
          <button type="button">Action</button>
        </ui-item-actions>
      </ui-item>
      <ui-item-separator />
      <ui-item size="sm">
        <ui-item-content>
          <ui-item-title>Second</ui-item-title>
        </ui-item-content>
      </ui-item>
    </ui-item-group>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class TestItemHost {}

describe('UiItem', () => {
  it('renders the full slot composition with data-slot attributes', async () => {
    await render(TestItemHost)

    expect(document.querySelector('[data-slot="item-group"]')).toBeInTheDocument()
    expect(document.querySelectorAll('[data-slot="item"]').length).toBe(2)
    expect(document.querySelector('[data-slot="item-media"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="item-content"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="item-title"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="item-description"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="item-actions"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="item-separator"]')).toBeInTheDocument()
    expect(screen.getByTestId('media-content')).toBeInTheDocument()
  })

  it('reflects variant and size on data attributes', async () => {
    await render(TestItemHost)

    const items = document.querySelectorAll('[data-slot="item"]')
    expect(items[0].getAttribute('data-variant')).toBe('outline')
    expect(items[0].getAttribute('data-size')).toBe('default')
    expect(items[1].getAttribute('data-size')).toBe('sm')
  })
})
