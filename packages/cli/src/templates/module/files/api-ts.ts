import type { ModuleNames } from '../../../names/names'
import { fittedCall }       from '../../code/code'
import { fitting }          from '../../code/code'

/** The head of the api function, on one line when it fits: given the module's deps once it has them. */
export function apiHead({ module, type, plural }: ModuleNames, withDeps: boolean): string {
  const params = [`${plural}: ${type}_Module`, ...withDeps ? [`deps: ${type}_Deps`] : []]
  return fittedCall('', `export function ${module}Api`, params, ' {')
}

/** The line of the api that opens its endpoints: `newt add route` adds each under it. */
export const ENDPOINTS_HEAD = '    endpoints: ['

/** A module's API: its endpoints, which its context's API joins, and its groups, which other modules write theirs on. */
export function apiTs(names: ModuleNames): string {
  const { folder, module, type, plural, path } = names
  return `import { endpoint, group, PageQuery } from '@newt-js/core/http'
import { ${type}CreateInput } from './${folder}.contract'
import type { ${type}_Module } from './${folder}.module'

${apiHead(names, false)}
  return {
${ENDPOINTS_HEAD}
      endpoint.post('/${path}', {
        body: ${type}CreateInput,
        status: 201,
${fitting(`        handler: ({ body }) => ${plural}.create(body),`, `        handler: ({ body }) =>\n          ${plural}.create(body),`)}
      }),
      endpoint.get('/${path}', {
        query: PageQuery,
${fitting(`        handler: ({ query }) => ${plural}.paginate({}, query),`, `        handler: ({ query }) =>\n          ${plural}.paginate({}, query),`)}
      }),
      endpoint.get('/${path}/:${module}Id', {
${fitting(`        handler: ({ params }) => ${plural}.get(params.${module}Id),`, `        handler: ({ params }) =>\n          ${plural}.get(params.${module}Id),`)}
      }),
    ],
    collection: group('/${path}'),
${fitting(`    item: group('/${path}/:${module}Id'),`, `    item: group(\n      '/${path}/:${module}Id',\n    ),`)}
  }
}
`
}
