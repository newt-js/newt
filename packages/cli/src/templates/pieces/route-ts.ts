import type { ModuleNames } from '../../names/names'
import type { PieceNames }  from '../../names/names'
import { fitting }          from '../code/code'
import { quoted }           from '../code/code'

/**
 * `takesId`: its input is the entity's id itself, a string it parses (`get(id: string)`), not a DTO that carries it.
 * `on`: what it is written on, `endpoint` at the API's root, or another module's group, `deps.workspace.api.item`.
 * `body`: the schema of its body, the use case's input, when its input is not the id of its path.
 * `id`: the param of its path that is the module's own id, `orderId` (or `id`), if it has one.
 */
export type RouteShape = {
  method: string
  path: string
  takesInput: boolean
  takesId: boolean
  returnsNothing: boolean
  on?: string
  body?: string
  id?: string
}

/** An endpoint that calls a use case: with the id of its path, or its body parsed by the use case's input, and answers what it tells. */
export function endpointLines({ plural }: ModuleNames, useCase: PieceNames, { method, path, takesInput, takesId, on = 'endpoint', body, id }: RouteShape): string {
  const input = !takesInput ? '' : id ? (takesId ? `params.${id}` : `{ id: params.${id} }`) : 'body'
  const takes = !takesInput ? '()' : id ? '({ params })' : '({ body })'
  const call = `${plural}.${useCase.camel}(${input})`
  return [
    `      ${on}.${method}(${quoted(path)}, {`,
    ...body ? [`        body: ${body},`] : [],
    fitting(`        handler: ${takes} => ${call},`, `        handler: ${takes} =>\n          ${call},`),
    '      }),',
  ].join('\n')
}

/** Tests that call the route, on a new entity when its path takes an id: it calls its use case with it, and refuses who has not signed in. */
export function routeTest({ plural }: ModuleNames, useCase: PieceNames, { method, path, takesInput, takesId, returnsNothing, id }: RouteShape): string {
  const url = path.split('/').map(segment => segment === `:${id}` ? '${created.id}' : segment).join('/')
  const verb = method.toUpperCase()
  const create = id ? `\n  const created = await ${plural}.create({ name: 'First' })` : ''
  const target = url.includes('${') ? `\`${url}\`` : quoted(url)
  const request = `call('${verb}', ${target})`
  return `test('${verb} ${path} calls ${useCase.camel}', async () => {${create}
  const called = spyOn(${plural}, '${useCase.camel}')

  const response = await ${request}
  expect(response?.status).toBe(${returnsNothing ? 204 : 200})
  expect(called).toHaveBeenCalledWith(${!takesInput ? '' : takesId ? 'created.id' : '{ id: created.id }'})
})

test('${verb} ${path} refuses who has not signed in', async () => {${create}
  signedIn = false

  const response = await ${request}
  expect(response?.status).toBe(401)
})`
}
