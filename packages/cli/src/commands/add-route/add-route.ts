import { join }            from 'node:path'
import { default as ts }   from 'typescript'
// --------------------------------------------------------
import type { FileChange } from '../../changes/apply-change/apply-change'
import { firstIn }         from '../../changes/code-changes/code-changes'
import { moduleNames }     from '../../names/names'
import { useCaseNames }    from '../../names/names'
import { findModule }      from '../../project/project'
import { useCaseOf }       from '../../project/project'
import { ENDPOINTS_HEAD }  from '../../templates/module/files/api-ts'
import { endpointLines }   from '../../templates/pieces/route-ts'
import { routeTest }       from '../../templates/pieces/route-ts'
import { BACKEND_OPTION }  from '../command'
import { CommandError }    from '../command'
import { defineCommand }   from '../command'

type RegisteredRoute = { file: string, handler: string }

const shapeOf = (path: string) => path.replace(/:[^/]+/g, ':')

/** The api file under `src` that declares `method` at a path of the shape of `path`, whatever its params are called, with what it says; null when none does. `on`: `endpoint`, or the group it is written on, `deps.workspace.api.item`. */
async function routeFileWith(src: string, method: string, path: string, on: string): Promise<RegisteredRoute | null> {
  for await (const file of new Bun.Glob('**/*.api.ts').scan(src)) {
    const source = ts.createSourceFile(file, await Bun.file(join(src, file)).text(), ts.ScriptTarget.Latest, true)
    const found = firstIn(source, node => {
      if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression) || node.expression.name.text !== method || node.expression.expression.getText(source) !== on) return undefined
      const [first, ...rest] = node.arguments
      return first && ts.isStringLiteralLike(first) && shapeOf(first.text) === shapeOf(path) ? { file: join('src', file), handler: rest.map(each => each.getText(source)).join(', ') } : undefined
    })
    if (found) return found
  }
  return null
}

const USAGE = 'newt add route takes the module and the use case it calls, as in newt add route sales/order mark-paid'

const METHODS = ['get', 'post', 'put', 'patch', 'delete']

const PATH = /^\/[A-Za-z0-9/:_-]*$/

/** The module of its context a path is under, `/workspaces/:workspaceId/notes` of `workspace`, with its param and what is left. */
function parentOf(path: string, own: string, modules: string[]) {
  const [, segment, param, rest = ''] = /^\/([^/:]+)\/(:[^/]+)(\/.*)?$/.exec(path) ?? []
  const parent = modules.filter(each => each !== own).map(each => moduleNames(each)).find(each => each.path === segment)
  return parent ? { names: parent, param: param!, rest } : null
}

export const ADD_ROUTE = defineCommand({
  name: 'add route',
  summary: 'Adds an endpoint to a module that calls one of its use cases',
  args: '<context>/<module> <use-case>',
  options: {
    method: { type: 'string', value: 'method', description: `${METHODS.join(', ')}; post by default` },
    path: { type: 'string', value: 'path', description: "Its path under /<context>/api; /<module's plural>/:<module>Id/<use-case> by default" },
    backend: BACKEND_OPTION,
  },
  run: async ({ args, cwd, options }) => {
    const [given, name, ...rest] = args
    if (name === undefined || rest.length > 0) throw new CommandError(USAGE)
    const method = (options.method ?? 'post').toLowerCase()
    if (!METHODS.includes(method)) throw new CommandError(`'${options.method}' is not a method: ${METHODS.join(', ')}`)
    const { backend, folder, module, context, modules, file } = await findModule(given, cwd, options.backend, USAGE)
    const useCase = useCaseNames(name)
    const full = options.path ?? `/${module.path}/:${module.module}Id/${useCase.folder}`
    if (!PATH.test(full)) throw new CommandError(`'${full}' is not a path: it starts with / and has letters, digits and / : _ - alone`)
    if (full.startsWith('/api/')) throw new CommandError(`'${full}' starts with /api, which every route is under already: give --path ${full.slice('/api'.length)}`)
    const repeats = module.path !== context.folder && (full === `/${context.folder}` || full.startsWith(`/${context.folder}/`))
    if (repeats) throw new CommandError(`'${full}' starts with /${context.folder}, which every route of the context is under already: give --path ${full.slice(context.folder.length + 1) || '/'}`)
    if (full === '/files' || full.startsWith('/files/')) throw new CommandError(`'${full}' is where the files of ${context.folder} are served: give the route another --path`)
    const segments = full.split('/').slice(1)
    if (segments.some(segment => segment === '' || segment === ':')) throw new CommandError(`'${full}' has an empty segment: no // and no / at the end`)
    const params = segments.filter(segment => segment.startsWith(':'))
    const twice = params.find((param, at) => params.indexOf(param) !== at)
    if (twice) throw new CommandError(`'${full}' has ${twice} twice: name each param once`)
    // Under another module's thing, it is written on that module's group, given by its deps.
    const parent = parentOf(full, module.folder, modules)
    if (parent && parent.param !== `:${parent.names.module}Id`) {
      const fixed = `/${parent.names.path}/:${parent.names.module}Id${parent.rest}`
      throw new CommandError(`'${full}' names ${parent.names.folder}'s id ${parent.param}, and its group names it :${parent.names.module}Id: give --path ${fixed}`)
    }
    if (parent && parent.rest === '') throw new CommandError(`'${full}' is ${parent.names.folder}'s own path: give the route a path under it, as ${full}/${module.path}`)
    const deps = await Bun.file(join(cwd, file('.deps.ts'))).text().catch(() => '')
    if (parent && !new RegExp(`^\\s*${parent.names.module}\\s*:`, 'm').test(deps)) {
      throw new CommandError(`'${full}' is under ${parent.names.folder}, and ${module.folder} does not use it: let it with newt add deps ${given} ${parent.names.folder}, and newt writes the endpoint on its group`)
    }
    const on = parent ? `deps.${parent.names.module}.api.item` : 'endpoint'
    const path = parent ? parent.rest : full
    const code = await Bun.file(join(cwd, file('.module.ts'))).text().catch(() => '')
    const found = useCaseOf(code, `${module.type}_Module`, useCase.camel)
    if (!found) throw new CommandError(`${module.type}_Module has no use case ${useCase.camel}: add it with newt add use-case ${given} ${name}`)
    if (found.inputs > 1) throw new CommandError(`${useCase.camel} takes ${found.inputs} inputs, and an endpoint gives one: write its endpoint by hand in ${module.folder}.api.ts`)
    // The module's own id, in the part of the path it writes: under another module's group, that one's id is not it.
    const own = path.split('/').find(segment => segment === `:${module.module}Id` || segment === ':id')
    const id = own?.slice(1)
    const hasId = id !== undefined
    const takesInput = found.inputs === 1
    if (takesInput && !hasId && ['get', 'delete'].includes(method)) {
      throw new CommandError(`${useCase.camel} takes an input, and a ${method.toUpperCase()} has no body to give it: put :${module.module}Id in --path, or use post, put or patch`)
    }
    // Its body is parsed by the use case's input, a schema of the module's contract.
    const body = takesInput && !hasId ? found.input ?? '' : undefined
    if (body !== undefined && !/^[A-Z]\w*Input$/.test(body)) {
      throw new CommandError(`${useCase.camel} takes ${body || 'an input of no type'}, not an input of ${module.folder}.contract.ts that parses a body: put :${module.module}Id in --path, or write its endpoint by hand in ${module.folder}.api.ts, with its body's schema`)
    }
    const shape = { method, path, takesInput, takesId: found.input === 'string', returnsNothing: found.returnsNothing, on, ...body ? { body } : {}, ...id ? { id } : {} }
    const registered = await routeFileWith(join(cwd, backend, 'src'), method, path, on)
    const again = registered !== null && registered.handler.includes(`.${useCase.camel}(`)
    if (registered && !again) throw new CommandError(`${registered.file} has ${method.toUpperCase()} ${full} already: give the route another --path or --method`)
    const testable = !parent && (!shape.takesInput || hasId)
    const changes: FileChange[] = [
      ...again ? [] : [{
        action: 'insert-lines',
        path: file('.api.ts'),
        anchor: ENDPOINTS_HEAD,
        position: 'after',
        lines: endpointLines(module, useCase, shape).split('\n'),
        imports: body ? [`import { ${body} } from './${module.folder}.contract'`] : [],
      } satisfies FileChange],
      ...testable ? [{ action: 'append-block' as const, path: file('.module.test.ts'), block: routeTest(module, useCase, shape), imports: ["import { spyOn } from 'bun:test'"] }] : [],
    ]
    const why = parent ? `is under ${parent.names.folder}` : 'takes a body'
    const untested = testable ? [] : [`${method.toUpperCase()} ${full} ${why}, so newt wrote no test for it: write one in ${module.folder}.module.test.ts`]
    const unused = params.filter(param => param !== parent?.param && (param !== own || !shape.takesInput)).map(param => `${param} of ${full} is not given to ${useCase.camel}: read it in ${module.folder}.api.ts, params.${param.slice(1)}`)
    return { changes, warnings: [...untested, ...unused], nextSteps: [`bun test ${folder}`] }
  },
})
