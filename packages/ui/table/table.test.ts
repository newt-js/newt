import { render }         from '@testing-library/angular'
import { screen }         from '@testing-library/angular'
// --------------------------------------------------------
import { UiTable }        from './table'
import { UiTableBody }    from './table'
import { UiTableCaption } from './table'
import { UiTableCell }    from './table'
import { UiTableFooter }  from './table'
import { UiTableHead }    from './table'
import { UiTableHeader }  from './table'
import { UiTableRow }     from './table'

describe('TableComponents', () => {
  describe('UiTable', () => {
    it('renders the table', async () => {
      await render(`<table ui-table aria-label="Invoices"></table>`, {
        imports: [UiTable],
      })

      expect(screen.getByRole('table', { name: 'Invoices' })).toBeInTheDocument()
    })

    it('applies the default variant classes', async () => {
      await render(`<table ui-table aria-label="Invoices"></table>`, {
        imports: [UiTable],
      })

      expect(screen.getByRole('table', { name: 'Invoices' })).toHaveClass('w-full', 'caption-bottom', 'text-sm')
    })

    it('applies the striped variant classes', async () => {
      await render(`<table ui-table variant="striped" aria-label="Invoices"></table>`, {
        imports: [UiTable],
      })

      expect(screen.getByRole('table', { name: 'Invoices' })).toHaveClass('[&_tbody_tr:nth-child(odd)]:bg-muted/50')
    })

    it('applies the bordered variant classes', async () => {
      await render(`<table ui-table variant="bordered" aria-label="Invoices"></table>`, {
        imports: [UiTable],
      })

      expect(screen.getByRole('table', { name: 'Invoices' })).toHaveClass('border', 'border-border')
    })

    it('applies the compact size classes', async () => {
      await render(`<table ui-table size="compact" aria-label="Invoices"></table>`, {
        imports: [UiTable],
      })

      expect(screen.getByRole('table', { name: 'Invoices' })).toHaveClass('[&_td]:py-2', '[&_th]:py-2')
    })

    it('applies the comfortable size classes', async () => {
      await render(`<table ui-table size="comfortable" aria-label="Invoices"></table>`, {
        imports: [UiTable],
      })

      expect(screen.getByRole('table', { name: 'Invoices' })).toHaveClass('[&_td]:py-4', '[&_th]:py-4')
    })
  })

  describe('UiTableHeader', () => {
    it('renders the table header', async () => {
      await render(`<table><thead ui-table-header><tr><th>Invoice</th></tr></thead></table>`, {
        imports: [UiTableHeader],
      })

      expect(screen.getByRole('columnheader', { name: 'Invoice' })).toBeVisible()
    })

    it('applies the default header classes', async () => {
      await render(`<table><thead ui-table-header><tr><th>Invoice</th></tr></thead></table>`, {
        imports: [UiTableHeader],
      })

      expect(screen.getByRole('rowgroup')).toHaveClass('[&_tr]:border-b')
    })
  })

  describe('UiTableBody', () => {
    it('renders the table body', async () => {
      await render(`<table><tbody ui-table-body><tr><td>INV001</td></tr></tbody></table>`, {
        imports: [UiTableBody],
      })

      expect(screen.getByRole('cell', { name: 'INV001' })).toBeVisible()
    })

    it('applies the default body classes', async () => {
      await render(`<table><tbody ui-table-body><tr><td>INV001</td></tr></tbody></table>`, {
        imports: [UiTableBody],
      })

      expect(screen.getByRole('rowgroup')).toHaveClass('[&_tr:last-child]:border-0')
    })
  })

  describe('UiTableRow', () => {
    it('renders the table row', async () => {
      await render(`<table><tbody><tr ui-table-row><td>INV001</td></tr></tbody></table>`, {
        imports: [UiTableRow],
      })

      expect(screen.getByRole('row')).toHaveTextContent('INV001')
    })

    it('applies the default row classes', async () => {
      await render(`<table><tbody><tr ui-table-row><td>INV001</td></tr></tbody></table>`, {
        imports: [UiTableRow],
      })

      expect(screen.getByRole('row')).toHaveClass('border-b', 'transition-colors', 'hover:bg-muted/50')
    })
  })

  describe('UiTableHead', () => {
    it('renders the table head', async () => {
      await render(`<table><thead><tr><th ui-table-head>Invoice</th></tr></thead></table>`, {
        imports: [UiTableHead],
      })

      expect(screen.getByRole('columnheader', { name: 'Invoice' })).toBeVisible()
    })

    it('applies the default head classes', async () => {
      await render(`<table><thead><tr><th ui-table-head>Invoice</th></tr></thead></table>`, {
        imports: [UiTableHead],
      })

      expect(screen.getByRole('columnheader', { name: 'Invoice' })).toHaveClass(
        'h-10',
        'px-2',
        'text-start',
        'align-middle',
        'font-medium',
      )
    })
  })

  describe('UiTableCell', () => {
    it('renders the table cell', async () => {
      await render(`<table><tbody><tr><td ui-table-cell>INV001</td></tr></tbody></table>`, {
        imports: [UiTableCell],
      })

      expect(screen.getByRole('cell', { name: 'INV001' })).toBeVisible()
    })

    it('applies the default cell classes', async () => {
      await render(`<table><tbody><tr><td ui-table-cell>INV001</td></tr></tbody></table>`, {
        imports: [UiTableCell],
      })

      expect(screen.getByRole('cell', { name: 'INV001' })).toHaveClass('p-2', 'align-middle')
    })
  })

  describe('UiTableCaption', () => {
    it('renders the table caption', async () => {
      await render(`<table><caption ui-table-caption>Recent invoices</caption></table>`, {
        imports: [UiTableCaption],
      })

      expect(screen.getByText('Recent invoices')).toBeVisible()
    })

    it('applies the default caption classes', async () => {
      await render(`<table><caption ui-table-caption>Recent invoices</caption></table>`, {
        imports: [UiTableCaption],
      })

      expect(screen.getByText('Recent invoices')).toHaveClass('mt-4', 'text-sm', 'text-muted-foreground')
    })
  })

  describe('UiTableFooter', () => {
    it('renders the footer content', async () => {
      await render(`<table><tfoot ui-table-footer><tr><td>Invoice total</td></tr></tfoot></table>`, {
        imports: [UiTableFooter],
      })

      expect(screen.getByText('Invoice total')).toBeVisible()
    })

    it('applies the default footer classes', async () => {
      await render(`<table><tfoot ui-table-footer><tr><td>Total</td></tr></tfoot></table>`, {
        imports: [UiTableFooter],
      })

      expect(screen.getByRole('rowgroup')).toHaveClass('border-t', 'bg-muted/50', 'font-medium')
    })
  })
})
