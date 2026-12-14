import type { ModuleNames } from '../../../names/names'
import { fittedCall }       from '../../code/code'
import { fitting }          from '../../code/code'

export function moduleTs(names: ModuleNames): string {
  const { folder, module, type } = names
  const lines = moduleLines(names, false)
  return `import { DomainEventEmitter, mapPage, Module, UseCase, type Page, type PageRequest } from '@newt-js/core'
import type { ContextBase } from '@newt-js/core/application'
import { ${type}NotFound } from './errors/${folder}-not-found'
import { ${type}_Created } from './events/${folder}-created'
import { ${type} } from './${folder}'
import { ${type}_Repository } from './${folder}.repository'
import { register${type}Routes } from './${folder}.routes'
import { ${type}CreateInput, ${type}Filter, type ${type}DTO, type ${type}Sort } from './${folder}.contract'
import { ${type}Id } from './attributes/${folder}-id'

export class ${type}_Module extends Module {
${lines.initialize}
${lines.created}
    return module
  }

  readonly events = {
    created: new DomainEventEmitter(this.bus, ${type}_Created),
  }

  readonly routes

${lines.constructor}
${lines.super}
${lines.routes}
  }

  @UseCase()
${fitting(`  async create(input: ${type}CreateInput): Promise<${type}DTO> {`, `  async create(\n    input: ${type}CreateInput,\n  ): Promise<${type}DTO> {`)}
    const props = ${type}CreateInput.parse(input)
${fitting(`    const ${module} = ${type}.create(props)`, `    const ${module} =\n      ${type}.create(props)`)}
    await this.repository.persist(${module})
    return ${module}.toDTO()
  }

  @UseCase()
  async get(id: string): Promise<${type}DTO> {
    const [${module}] = await this.repository.find(
      { id: new ${type}Id(id) },
      { limit: 1 },
    )
    if (!${module}) {
      throw new ${type}NotFound()
    }
    return ${module}.toDTO()
  }

  @UseCase()
  async find(
    criteria: ${type}Filter,
    sort?: ${type}Sort,
  ): Promise<${type}DTO[]> {
    const found = await this.repository.find(
      ${type}Filter.toCriteria(criteria),
      { orderBy: ${type}Filter.toOrder(sort) },
    )
    return found.map(each => each.toDTO())
  }

  @UseCase()
  async paginate(
    criteria: ${type}Filter,
    page: PageRequest,
  ): Promise<Page<${type}DTO>> {
    const found = await this.repository.paginate(
      ${type}Filter.toCriteria(criteria),
      page,
      { newestFirst: true },
    )
    return mapPage(found, each => each.toDTO())
  }

  @UseCase()
  async count(criteria: ${type}Filter): Promise<number> {
    return this.repository.count(${type}Filter.toCriteria(criteria))
  }
}
`
}

/** The lines of a module that change when it starts to take deps: without them, and with them. */
export function moduleLines({ name, type }: ModuleNames, withDeps: boolean) {
  const deps = (text: string) => withDeps ? text : ''
  return {
    initialize: `  static initialize(\n    base: ContextBase,\n${deps(`    deps: ${type}_Deps,\n`)}  ): ${type}_Module {`,
    created: `    const repository = new ${type}_Repository(base)\n${fittedCall('    ', `const module = new ${type}_Module`, ['base', 'repository', ...withDeps ? ['deps'] : []])}`,
    constructor: `  private constructor(\n    base: ContextBase,\n    private readonly repository: ${type}_Repository,\n${deps(`    private readonly deps: ${type}_Deps,\n`)}  ) {`,
    super: `    super('${name}', base${deps(', deps')})`,
    routes: `    this.routes = register${type}Routes(base.router, this${deps(', deps')})`,
  }
}
