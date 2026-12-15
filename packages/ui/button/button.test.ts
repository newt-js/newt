import { NgIcon }       from '@ng-icons/core'
import { provideIcons } from '@ng-icons/core'
import { lucideSun }    from '@ng-icons/lucide'
import { render }       from '@testing-library/angular'
import { screen }       from '@testing-library/angular'
import { waitFor }      from '@testing-library/angular'
// --------------------------------------------------------
import { UiButton }     from './button'

describe('UiButton', () => {
  describe('basic rendering', () => {
    it('creates successfully', async () => {
      await render('<button type="button" ui-button>Test</button>', {
        imports: [UiButton],
      })

      expect(screen.getByRole('button')).toBeVisible()
    })
  })

  describe('disabled state', () => {
    it('applies disabled classes when disabled is true', async () => {
      await render('<button type="button" ui-button [disabled]="true">Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('pointer-events-none')
      expect(button).toHaveClass('opacity-50')
    })

    it('does not apply disabled classes when disabled is false', async () => {
      await render('<button type="button" ui-button [disabled]="false">Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).not.toHaveClass('pointer-events-none')
      expect(button).not.toHaveClass('opacity-50')
    })
  })

  describe('loading state', () => {
    it('renders loading icon when loading is true', async () => {
      const { container } = await render('<button type="button" ui-button [loading]="true">Button</button>', {
        imports: [UiButton],
      })

      const loadingIcon = container.querySelector('ng-icon')
      expect(loadingIcon).toBeInTheDocument()
      expect(loadingIcon).toHaveClass('animate-spin')
    })

    it('does not render loading icon when loading is false', async () => {
      const { container } = await render('<button type="button" ui-button [loading]="false">Button</button>', {
        imports: [UiButton],
      })

      const loadingIcon = container.querySelector('ng-icon')
      expect(loadingIcon).not.toBeInTheDocument()
    })

    it('applies loading classes when loading is true', async () => {
      await render('<button type="button" ui-button [loading]="true">Button</button>', {
        imports: [UiButton, NgIcon],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('opacity-50')
      expect(button).toHaveClass('pointer-events-none')
    })
  })

  describe('size variants', () => {
    it('applies default size classes', async () => {
      await render('<button type="button" ui-button>Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('h-8')
      expect(button).toHaveClass('gap-1.5')
      expect(button).toHaveClass('px-2.5')
    })

    it('applies xs size classes', async () => {
      await render('<button type="button" ui-button size="xs">Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('h-6')
      expect(button).toHaveClass('gap-1')
      expect(button).toHaveClass('px-2')
    })

    it('applies sm size classes', async () => {
      await render('<button type="button" ui-button size="sm">Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('h-7')
      expect(button).toHaveClass('gap-1')
      expect(button).toHaveClass('px-2.5')
    })

    it('applies lg size classes', async () => {
      await render('<button type="button" ui-button size="lg">Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('h-9')
      expect(button).toHaveClass('gap-1.5')
      expect(button).toHaveClass('px-2.5')
    })

    it('applies icon size classes', async () => {
      await render('<button type="button" ui-button size="icon">Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('size-8')
    })

    it('applies icon-xs size classes', async () => {
      await render('<button type="button" ui-button size="icon-xs">Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('size-6')
    })

    it('applies icon-sm size classes', async () => {
      await render('<button type="button" ui-button size="icon-sm">Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('size-7')
    })

    it('applies icon-lg size classes', async () => {
      await render('<button type="button" ui-button size="icon-lg">Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('size-9')
    })
  })

  describe('type variants', () => {
    it('applies default type classes', async () => {
      await render('<button type="button" ui-button>Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('bg-primary')
      expect(button).toHaveClass('text-primary-foreground')
    })

    it('applies destructive type classes', async () => {
      await render('<button type="button" ui-button variant="destructive">Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('bg-destructive/10')
      expect(button).toHaveClass('text-destructive')
    })

    it('applies outline type classes', async () => {
      await render('<button type="button" ui-button variant="outline">Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('border-border')
      expect(button).toHaveClass('bg-background')
    })

    it('applies secondary type classes', async () => {
      await render('<button type="button" ui-button variant="secondary">Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('bg-secondary')
      expect(button).toHaveClass('text-secondary-foreground')
    })

    it('applies ghost type classes', async () => {
      await render('<button type="button" ui-button variant="ghost">Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button.className).toContain('hover:bg-muted')
      expect(button.className).toContain('hover:text-foreground')
    })

    it('applies link type classes', async () => {
      await render('<button type="button" ui-button variant="link">Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button.className).toContain('text-primary')
      expect(button.className).toContain('underline-offset-4')
      expect(button.className).toContain('hover:underline')
    })
  })

  describe('shape variants', () => {
    it('applies default shape classes', async () => {
      await render('<button type="button" ui-button>Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('rounded-lg')
    })

    it('applies circle shape classes', async () => {
      await render('<button type="button" ui-button shape="circle">Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('rounded-full')
    })

    it('applies square shape classes', async () => {
      await render('<button type="button" ui-button shape="square">Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      expect(button).toHaveClass('rounded-none')
    })
  })

  describe('iconOnly detection', () => {
    it('sets data-icon-only attribute when button has only an icon', async () => {
      await render('<button type="button" ui-button><ng-icon name="lucideSun" /></button>', {
        imports: [UiButton, NgIcon],
        providers: [provideIcons({ lucideSun })],
      })

      const button = screen.getByRole('button')
      await waitFor(() => {
        expect(button).toHaveAttribute('data-icon-only')
      })
    })

    it('does not set data-icon-only when button has text and icon', async () => {
      await render(
        `<button type="button" ui-button>
          Button
          <ng-icon name="lucideSun" />
        </button>`,
        {
          imports: [UiButton, NgIcon],
          providers: [provideIcons({ lucideSun })],
        },
      )

      const button = screen.getByRole('button')
      await waitFor(() => {
        expect(button).not.toHaveAttribute('data-icon-only')
      })
    })

    it('does not set data-icon-only when button has only text', async () => {
      await render('<button type="button" ui-button>Button</button>', {
        imports: [UiButton],
      })

      const button = screen.getByRole('button')
      await waitFor(() => {
        expect(button).not.toHaveAttribute('data-icon-only')
      })
    })

    it('does not set data-icon-only when button has icon before text', async () => {
      await render(
        `<button type="button" ui-button>
          <ng-icon name="lucideSun" />
          Button
        </button>`,
        {
          imports: [UiButton, NgIcon],
          providers: [provideIcons({ lucideSun })],
        },
      )

      const button = screen.getByRole('button')
      await waitFor(() => {
        expect(button).not.toHaveAttribute('data-icon-only')
      })
    })
  })
})
