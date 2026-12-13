import type { PieceNames } from '../../names/names'

/** What every .tsx of pages starts with: its JSX is HTML, @newt-js/html's, whatever JSX the backend's other .tsx are. */
export const JSX_PRAGMA = '/** @jsxImportSource @newt-js/html */'

/** Import lines aligned at their `from`, as the lint wants them; a `// ---` line between packages and local files. */
function aligned(lines: string[]): string {
  const width = Math.max(...lines.filter(each => each.includes(' from ')).map(each => each.indexOf(' from ')))
  return lines.map(each => each.includes(' from ') ? `${each.slice(0, each.indexOf(' from ')).padEnd(width)}${each.slice(each.indexOf(' from '))}` : each).join('\n')
}

/** `../../` from a folder of pages `depth` deep, to the context's folder. */
function up(depth: number): string {
  return '../'.repeat(depth + 1)
}

/** A page, composed of the kit: its whole document, its layout too, and its card, to fill with the kit's components and its regions. */
export function pageTsx(page: PieceNames, title: string): string {
  return `${JSX_PRAGMA}
${aligned([
    'import { page } from \'@newt-js/core/http\'',
    'import { Document } from \'@newt-js/html\'',
    'import { Card } from \'@newt-js/ui-basecoat\'',
    'import { Page } from \'@newt-js/ui-basecoat\'',
    'import { Text } from \'@newt-js/ui-basecoat\'',
  ])}

/** ${title}: what this page shows, and what can be done in it. */
export const ${page.type}Page = page(({ stylesheet, datastar, live }) => (
  <Document lang="en" title="${title}" stylesheet={stylesheet} datastar={datastar} live={live}>
    <Page>
      <Card title="${title}">
        <Text tone="muted">${title}</Text>
      </Card>
    </Page>
  </Document>
))
`
}

/** A page's routes: the page, at its group's own path, and, as they are added, its regions' GETs and its actions' POSTs. */
export function pageRoutesTs(page: PieceNames): string {
  return `${aligned([
    'import type { HttpGroup } from \'@newt-js/core/http\'',
    '// --------------------------------------------------------',
    `import { ${page.type}Page } from './${page.folder}.page'`,
  ])}

/** The ${page.words} page, and what it is made of: its regions, GETs, and its actions, POSTs, under its path. */
export function register${page.type}Page<Path extends string>(page: HttpGroup<Path>): void {
  page.get('', ${page.type}Page)
}
`
}

/** The head of a page's routes, after which newt registers what is added to it. */
export const pageRoutesHead = (page: PieceNames) => `export function register${page.type}Page<Path extends string>(page: HttpGroup<Path>): void {`

/** A context's pages: each one registered on the pages' router, at its path, as a group of its own. */
export function contextPagesTs(context: PieceNames): string {
  return `import type { HttpRouter } from '@newt-js/core/http'

/** The pages of ${context.words}: each one a group of the pages' router, at its path, behind its middleware. */
export function register${context.type}Pages(router: HttpRouter): void {
}
`
}

/** The head of a context's pages, after which newt registers each page added. */
export const contextPagesHead = (context: PieceNames) => `export function register${context.type}Pages(router: HttpRouter): void {`

/** A region: painted with its page, and again on its own, with its signals, as they change or as its events happen. */
export function regionTsx(region: PieceNames): string {
  return `${JSX_PRAGMA}
${aligned([
    'import { region } from \'@newt-js/core/http\'',
    'import { Stack } from \'@newt-js/ui-basecoat\'',
    'import { Text } from \'@newt-js/ui-basecoat\'',
    'import { z } from \'zod\'',
  ])}

/** The ${region.words}: painted with its page, and again on its own as its signals change, or as its events happen. */
export const ${region.type}Region = region('${region.folder}', {
  on: [],
  signals: z.object({}),
  render: () => (
    <Stack>
      <Text tone="muted">${region.words}</Text>
    </Stack>
  ),
})
`
}

/** A dialog: what opens it, by its signal, and what it shows, the kit's Dialog. */
export function dialogTsx(dialog: PieceNames): string {
  return `${JSX_PRAGMA}
${aligned([
    'import { Dialog } from \'@newt-js/ui-basecoat\'',
    'import { Text } from \'@newt-js/ui-basecoat\'',
    'import { dialog } from \'@newt-js/ui-basecoat\'',
  ])}

/** What opens the ${dialog.words} dialog, its own signal, never its action's: a button's on('click', ${dialog.camel}Dialog.open). */
export const ${dialog.camel}Dialog = dialog('${dialog.camel}Dialog')

/** The ${dialog.words} dialog. */
export function ${dialog.type}Dialog() {
  return (
    <Dialog of={${dialog.camel}Dialog} title="${dialog.words[0]!.toUpperCase()}${dialog.words.slice(1)}" closeLabel="Close">
      <Text tone="muted">${dialog.words}</Text>
    </Dialog>
  )
}
`
}

/** A form: what its action takes, bound by field, sent to it. `from` is where its action is, from the form's folder. */
export function formTsx(form: PieceNames, action: PieceNames, from: string): string {
  return `${JSX_PRAGMA}
${aligned([
    'import { Form } from \'@newt-js/core/http\'',
    'import { Button } from \'@newt-js/ui-basecoat\'',
    'import { Inline } from \'@newt-js/ui-basecoat\'',
    'import { Stack } from \'@newt-js/ui-basecoat\'',
    '// --------------------------------------------------------',
    `import { ${action.type}Action } from '${from}'`,
  ])}

/** The ${form.words} form: what ${action.type}Action takes, each field bound with field(${action.type}Action, '…'), its errors by field. */
export function ${form.type}Form() {
  return (
    <Form action={${action.type}Action} initial={{}}>
      <Stack>
        <Inline justify="end">
          <Button type="submit">${action.words[0]!.toUpperCase()}${action.words.slice(1)}</Button>
        </Inline>
      </Stack>
    </Form>
  )
}
`
}

/**
 * What an action sends its use case: its input, as its module's contract parses it; nothing; or one value, a string, a number or
 * a boolean, by its name.
 */
export type ActionInput = { kind: 'schema', name: string, file: string } | { kind: 'none' } | { kind: 'value', name: string, type: 'string' | 'number' | 'boolean' }

/** What an action calls: one use case of a module, with what it sends it. */
export type ActionCall = { module: string, moduleType: string, moduleFile: string, useCase: string, input: ActionInput }

/** An action: a form's or a button's, named as its file, which calls one use case of its module with what its schema parsed. */
export function actionTs(action: PieceNames, depth: number, { module, moduleType, moduleFile, useCase, input }: ActionCall): string {
  const lines = [
    'import type { ActionProps } from \'@newt-js/core/http\'',
    'import { action } from \'@newt-js/core/http\'',
    ...input.kind === 'schema' ? [] : ['import { z } from \'zod\''],
    '// --------------------------------------------------------',
    `import type { ${moduleType} } from '${up(depth)}modules/${module}/${moduleFile}'`,
    ...input.kind === 'schema' ? [`import { ${input.name} } from '${up(depth)}modules/${module}/${input.file}'`] : [],
  ]
  const schema = input.kind === 'schema' ? input.name : input.kind === 'value' ? `z.object({ ${input.name}: z.${input.type}() })` : 'z.object({})'
  const taken = input.kind === 'schema' ? 'input' : input.kind === 'value' ? `{ ${input.name} }` : '_input'
  const sent = input.kind === 'schema' ? 'input' : input.kind === 'value' ? input.name : ''
  return `${aligned(lines)}

/** ${action.words[0]!.toUpperCase()}${action.words.slice(1)}: the ${module} module's ${useCase}, with what its form or its button sends, and its path's params. */
export const ${action.type}Action = action('${action.folder}', {
  input: ${schema},
  run: (${taken}, { modules: { ${module} } }: ActionProps<{ ${module}: ${moduleType} }>) => ${module}.${useCase}(${sent}),
})
`
}
