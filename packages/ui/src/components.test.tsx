import { describe }       from 'bun:test'
import { expect }         from 'bun:test'
import { test }           from 'bun:test'
import { renderToString } from 'react-dom/server'
// --------------------------------------------------------
import { Alert }          from './alert'
import { AlertTitle }     from './alert'
import { Badge }          from './badge'
import { Button }         from './button'
import { Card }           from './card'
import { CardContent }    from './card'
import { CardHeader }     from './card'
import { CardTitle }      from './card'
import { Empty }          from './empty'
import { EmptyTitle }     from './empty'
import { Field }          from './field'
import { FieldError }     from './field'
import { FieldLabel }     from './field'
import { Input }          from './input'
import { Skeleton }       from './skeleton'
import { Spinner }        from './spinner'
import { Table }          from './table'
import { TableBody }      from './table'
import { TableCell }      from './table'
import { TableRow }       from './table'

describe('@newt-js/ui', () => {

  test('renders each component with its slot, for the theme to find it', () => {
    const html = renderToString(
      <>
        <Alert variant="destructive"><AlertTitle>No</AlertTitle></Alert>
        <Badge>Nuevo</Badge>
        <Button variant="outline" size="sm">Guardar</Button>
        <Card><CardHeader><CardTitle>Título</CardTitle></CardHeader><CardContent>Algo</CardContent></Card>
        <Empty><EmptyTitle>Nada</EmptyTitle></Empty>
        <Field><FieldLabel htmlFor="name">Nombre</FieldLabel><Input id="name" /><FieldError>Mal</FieldError></Field>
        <Skeleton />
        <Spinner />
        <Table><TableBody><TableRow><TableCell>Uno</TableCell></TableRow></TableBody></Table>
      </>,
    )
    for (const slot of ['alert', 'badge', 'button', 'card', 'empty', 'field', 'input', 'skeleton', 'spinner', 'table']) {
      expect(html).toContain(`data-slot="${slot}"`)
    }
  })

  test('renders a button as its child, with asChild', () => {
    const html = renderToString(<Button asChild><a href="/contacts">Contactos</a></Button>)
    expect(html).toContain('<a')
    expect(html).toContain('data-slot="button"')
  })

})
