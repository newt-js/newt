import type { PieceNames } from '../../names/piece-names/piece-names'

/** Import lines aligned at their `from`, as the lint wants them; a `// ---` line between packages and local files. */
function aligned(lines: string[]): string {
  const width = Math.max(...lines.filter(each => each.includes(' from ')).map(each => each.indexOf(' from ')))
  return lines.map(each => each.includes(' from ') ? `${each.slice(0, each.indexOf(' from ')).padEnd(width)}${each.slice(each.indexOf(' from '))}` : each).join('\n')
}

/** `../../` from a folder of pages `depth` deep, to the context's folder. */
function up(depth: number): string {
  return '../'.repeat(depth + 1)
}

/** A page, composed of the kit: its card, to fill with the kit's components and its regions. */
export function pageTsx(title: string): string {
  return `${aligned([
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
  return `${aligned([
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

/** What an action calls: one use case of a module, with the schema of its input when the module has one. */
export type ActionCall = { module: string, moduleType: string, moduleFile: string, useCase: string, schema: { name: string, file: string } | null }

/** An action: a form's or a button's, which calls one use case of its module. */
export function actionTs(action: PieceNames, depth: number, { module, moduleType, moduleFile, useCase, schema }: ActionCall): string {
  const lines = [
    'import type { ActionProps } from \'@newt-js/core/http\'',
    'import { action } from \'@newt-js/core/http\'',
    ...schema ? [] : ['import { z } from \'zod\''],
    '// --------------------------------------------------------',
    `import type { ${moduleType} } from '${up(depth)}modules/${module}/${moduleFile}'`,
    ...schema ? [`import { ${schema.name} } from '${up(depth)}modules/${module}/${schema.file}'`] : [],
  ]
  return `${aligned(lines)}

/** ${action.words[0]!.toUpperCase()}${action.words.slice(1)}: the ${module} module's ${useCase}, with what its form or its button sends. */
export const ${action.camel} = action(
  ${schema ? schema.name : 'z.object({})'},
  (input, { modules: { ${module} } }: ActionProps<{ ${module}: ${moduleType} }>) => ${module}.${useCase}(input),
)
`
}
