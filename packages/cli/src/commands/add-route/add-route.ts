import { join }            from 'node:path'
import { default as ts }   from 'typescript'
// --------------------------------------------------------
import { moduleNames }     from '../../names/names'
import { useCaseNames }    from '../../names/names'
import { findModule }      from '../../project/project'
import { useCaseOf }       from '../../project/project'
import { routesHead }      from '../../templates/module/files/routes-ts'
import { routeLine }       from '../../templates/pieces/route-ts'
import { routeTest }       from '../../templates/pieces/route-ts'
import { CommandError }    from '../command'
import type { FileChange } from '../command'
import { defineCommand }   from '../command'

type RegisteredRoute = { file: string, handler: string }

const shapeOf = (path: string) => path.replace(/:[^/]+/g, ':')

/** The routes file under `src` that registers `method` at a path of the shape of `path`, whatever its params are called, with its handler's code; null when none does. `on`: the router or group it is on, `deps.workspace.routes.one`. */
async function routeFileWith(src: string, method: string, path: string, on = 'router'): Promise<RegisteredRoute | null> {
  for await (const file of new Bun.Glob('**/*.routes.ts').scan(src)) {
    const source = ts.createSourceFile(file, await Bun.file(join(src, file)).text(), ts.ScriptTarget.Latest, true)
    let handler: string | null = null
    const visit = (node: ts.Node) => {
      if (handler !== null) return
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === method && node.expression.expression.getText(source) === on) {
        const [first, ...rest] = node.arguments
        if (first && ts.isStringLiteralLike(first) && shapeOf(first.text) === shapeOf(path)) handler = rest.map(each => each.getText(source)).join(', ')
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
    if (handler !== null) return { file: join('src', file), handler }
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
  summary: 'Adds a route to a module that calls one of its use cases',
  args: '<context>/<module> <use-case>',
  options: {
    method: { type: 'string', value: 'method', description: `${METHODS.join(', ')}; post by default` },
    path: { type: 'string', value: 'path', description: "Its path under /<context>/api; /<module's plural>/:id/<use-case> by default" },
    backend: { type: 'string', value: 'folder', description: 'The backend, in a monorepo with several' },
  },
  run: async ({ args, cwd, options }) => {
    const [given, name, ...rest] = args
    if (name === undefined || rest.length > 0) throw new CommandError(USAGE)
    const method = (options.method ?? 'post').toLowerCase()
    if (!METHODS.includes(method)) throw new CommandError(`'${options.method}' is not a method: ${METHODS.join(', ')}`)
    const { backend, folder, module, context, modules } = await findModule(given, cwd, options.backend, USAGE)
    const useCase = useCaseNames(name)
    const full = options.path ?? `/${module.path}/:id/${useCase.folder}`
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
    // Under another module's thing, it hangs from that module's group, given by its deps.
    const parent = parentOf(full, module.folder, modules)
    if (parent && parent.rest === '') throw new CommandError(`'${full}' is ${parent.names.folder}'s own path: give the route a path under it, as ${full}/${module.path}`)
    const deps = await Bun.file(join(cwd, folder, `${module.folder}.deps.ts`)).text().catch(() => '')
    if (parent && !new RegExp(`^\\s*${parent.names.module}\\s*:`, 'm').test(deps)) {
      throw new CommandError(`'${full}' is under ${parent.names.folder}, and ${module.folder} does not use it: let it with newt add deps ${given} ${parent.names.folder}, and newt hangs the route from its group`)
    }
    const on = parent ? `deps.${parent.names.module}.routes.one` : 'router'
    const path = parent ? parent.rest : full
    const file = (suffix: string) => join(folder, `${module.folder}${suffix}`)
    const code = await Bun.file(join(cwd, file('.module.ts'))).text().catch(() => '')
    const routes = await Bun.file(join(cwd, file('.routes.ts'))).text().catch(() => '')
    const found = useCaseOf(code, `${module.type}_Module`, useCase.camel)
    if (!found) {
      throw new CommandError(`${module.type}_Module has no use case ${useCase.camel}: add it with newt add use-case ${given} ${name}`)
    }
    const parameters = found.inputs
    if (parameters > 1) {
      throw new CommandError(`${useCase.camel} takes ${parameters} inputs, and a route gives one: write its route by hand in ${module.folder}.routes.ts`)
    }
    const hasId = params.includes(':id')
    const shape = { method, path, takesInput: parameters === 1, takesId: found.input === 'string', returnsNothing: found.returnsNothing, on }
    if (shape.takesInput && !hasId && ['get', 'delete'].includes(method)) {
      throw new CommandError(`${useCase.camel} takes an input, and a ${method.toUpperCase()} has no body to give it: put :id in --path, or use post, put or patch`)
    }
    const registered = await routeFileWith(join(cwd, backend, 'src'), method, path, on)
    const again = registered !== null && registered.handler.includes(`.${useCase.camel}(`)
    if (registered && !again) throw new CommandError(`${registered.file} has ${method.toUpperCase()} ${full} already: give the route another --path or --method`)
    const testable = !parent && (!shape.takesInput || hasId)
    const changes: FileChange[] = [
      ...again ? [] : [{
        action: 'insert-lines',
        path: file('.routes.ts'),
        anchor: routesHead(module, routes.includes(`${module.type}_Deps`)),
        position: 'after',
        lines: routeLine(module, useCase, shape).split('\n'),
        imports: [],
      } satisfies FileChange],
      ...testable ? [{ action: 'append-block' as const, path: file('.module.test.ts'), block: routeTest(module, useCase, shape), imports: ["import { spyOn } from 'bun:test'"] }] : [],
    ]
    const why = parent ? `is under ${parent.names.folder}` : 'takes a body'
    const untested = testable ? [] : [`${method.toUpperCase()} ${full} ${why}, so newt wrote no test for it: write one in ${module.folder}.module.test.ts`]
    const unused = params.filter(param => param !== parent?.param && (param !== ':id' || !shape.takesInput)).map(param => `${param} of ${full} is not given to ${useCase.camel}: read it in ${module.folder}.routes.ts, request.params.${param.slice(1)}`)
    return { changes, warnings: [...untested, ...unused], nextSteps: [`bun test ${folder}`] }
  },
})
