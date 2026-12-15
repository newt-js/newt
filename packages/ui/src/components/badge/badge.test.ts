import { render }  from '@testing-library/angular'
import { screen }  from '@testing-library/angular'
// --------------------------------------------------------
import { UiBadge } from './badge'

describe('UiBadge', () => {
  describe('basic rendering', () => {
    it('creates successfully as ui-badge element', async () => {
      await render('<ui-badge>Badge</ui-badge>', {
        imports: [UiBadge],
      })

      expect(screen.getByText('Badge')).toBeVisible()
    })

    it('creates successfully as anchor element', async () => {
      await render('<a ui-badge href="#">Badge</a>', {
        imports: [UiBadge],
      })

      const link = screen.getByRole('link')
      expect(link).toBeVisible()
      expect(link.tagName).toBe('A')
    })
  })

  describe('base classes', () => {
    it('applies shared base classes to the host element', async () => {
      await render('<ui-badge>Badge</ui-badge>', {
        imports: [UiBadge],
      })

      const badge = screen.getByText('Badge')
      expect(badge).toHaveClass('inline-flex')
      expect(badge).toHaveClass('rounded-4xl')
      expect(badge).toHaveClass('text-xs')
      expect(badge).toHaveClass('font-medium')
      expect(badge).toHaveClass('whitespace-nowrap')
    })

    it('projects content via ng-content', async () => {
      await render('<ui-badge>Projected Content</ui-badge>', {
        imports: [UiBadge],
      })

      expect(screen.getByText('Projected Content')).toBeInTheDocument()
    })
  })

  describe('type variants', () => {
    it('applies default type classes', async () => {
      await render('<ui-badge>Badge</ui-badge>', {
        imports: [UiBadge],
      })

      const badge = screen.getByText('Badge')
      expect(badge).toHaveClass('bg-primary')
      expect(badge).toHaveClass('text-primary-foreground')
    })

    it('applies secondary type classes', async () => {
      await render('<ui-badge variant="secondary">Badge</ui-badge>', {
        imports: [UiBadge],
      })

      const badge = screen.getByText('Badge')
      expect(badge).toHaveClass('bg-secondary')
      expect(badge).toHaveClass('text-secondary-foreground')
    })

    it('applies destructive type classes', async () => {
      await render('<ui-badge variant="destructive">Badge</ui-badge>', {
        imports: [UiBadge],
      })

      const badge = screen.getByText('Badge')
      expect(badge).toHaveClass('bg-destructive/10')
      expect(badge).toHaveClass('text-destructive')
    })

    it('applies outline type classes', async () => {
      await render('<ui-badge variant="outline">Badge</ui-badge>', {
        imports: [UiBadge],
      })

      const badge = screen.getByText('Badge')
      expect(badge).toHaveClass('border-border')
      expect(badge).toHaveClass('text-foreground')
    })

    it('applies ghost type classes', async () => {
      await render('<ui-badge variant="ghost">Badge</ui-badge>', {
        imports: [UiBadge],
      })

      const badge = screen.getByText('Badge')
      expect(badge.className).toContain('[a&]:hover:bg-accent')
      expect(badge.className).toContain('[a&]:hover:text-accent-foreground')
    })

    it('applies link type classes', async () => {
      await render('<ui-badge variant="link">Badge</ui-badge>', {
        imports: [UiBadge],
      })

      const badge = screen.getByText('Badge')
      expect(badge.className).toContain('text-primary')
      expect(badge.className).toContain('underline-offset-4')
      expect(badge.className).toContain('[a&]:hover:underline')
    })
  })

  describe('custom class input', () => {
    it('merges custom class with variant classes', async () => {
      await render('<ui-badge class="mt-4">Badge</ui-badge>', {
        imports: [UiBadge],
      })

      const badge = screen.getByText('Badge')
      expect(badge).toHaveClass('mt-4')
      expect(badge).toHaveClass('bg-primary')
    })
  })
})
