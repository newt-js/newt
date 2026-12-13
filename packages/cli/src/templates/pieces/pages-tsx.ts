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

/** The frame of every page of a context: its whole document, with the kit's stylesheet, Datastar and the page's live stream. */
export function layoutTsx(title: string): string {
  return `${JSX_PRAGMA}
${aligned([
    'import { layout } from \'@newt-js/core/http\'',
    'import { Document } from \'@newt-js/html\'',
  ])}

/** The frame of every page of ${title}: its document, its title in the browser's tab. */
export default layout(({ children, stylesheet, datastar, live }) => (
  <Document lang="en" title="${title}" stylesheet={stylesheet} datastar={datastar} live={live}>
    {children}
  </Document>
))
`
}

/** A page, composed of the kit: its card, to fill with the kit's components and its regions. */
export function pageTsx(title: string): string {
  return `${JSX_PRAGMA}
${aligned([
    'import { page } from \'@newt-js/core/http\'',
    'import { Card } from \'@newt-js/ui-basecoat\'',
    'import { Page } from \'@newt-js/ui-basecoat\'',
    'import { Text } from \'@newt-js/ui-basecoat\'',
  ])}

/** ${title}: what this page shows, and what can be done in it. */
export default page(() => (
  <Page>
    <Card title="${title}">
      <Text tone="muted">${title}</Text>
    </Card>
  </Page>
))
`
}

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
export const ${region.type} = region('${region.folder}', {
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

/**
 * What an action sends its use case: its input, as its module's contract parses it; nothing; or one value, a string, a number or
 * a boolean, by its name.
 */
export type ActionInput = { kind: 'schema', name: string, file: string } | { kind: 'none' } | { kind: 'value', name: string, type: 'string' | 'number' | 'boolean' }

/** What an action calls: one use case of a module, with what it sends it. */
export type ActionCall = { module: string, moduleType: string, moduleFile: string, useCase: string, input: ActionInput }

/** An action: a form's or a button's, which calls one use case of its module. */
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

/** ${action.words[0]!.toUpperCase()}${action.words.slice(1)}: the ${module} module's ${useCase}, with what its form or its button sends. */
export const ${action.camel} = action(
  ${schema},
  (${taken}, { modules: { ${module} } }: ActionProps<{ ${module}: ${moduleType} }>) => ${module}.${useCase}(${sent}),
)
`
}
