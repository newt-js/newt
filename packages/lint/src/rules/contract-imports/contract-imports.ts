import { TSESLint }      from '@typescript-eslint/utils'
// --------------------------------------------------------
import { CORE }          from '../../ast/ast'
import { isTypeOnly }    from '../../ast/ast'
import { importsOf }     from '../../paths/paths'
import { isModuleEntry } from '../../paths/paths'
import { modulePlace }   from '../../paths/paths'
import { resolved }      from '../../paths/paths'
import { rootOf }        from '../../paths/paths'
import { sameModule }    from '../../paths/paths'

/** The packages a module's fields and contract may import: zod, to write them, and newt's core, for its value objects, filters and pages. */
const PACKAGES = new Set(['zod', CORE])

/**
 * A module's fields (`<m>.fields.ts`, what its entity is) and its contract (`<m>.contract.ts`,
 * what crosses it: its DTOs and the input of each use case) say what the data is, so they
 * are made only of zod, newt's core (value objects, `defineFilter`, `Page`, `PageRequest`),
 * the module's own value objects and other modules' DTOs; the contract also of its own
 * fields. Never the entity, the repository, the module or any other file, which would make
 * them depend on how the module works. Of another module they take only DTO types, from
 * its `index.ts` (`import type`).
 */
export const contractImports: TSESLint.RuleModule<'package' | 'file' | 'type'> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: { description: "A module's fields and contract import only zod, @newt-js/core, its value objects (and the contract its fields) and other modules' DTO types." },
    messages: {
      package: "'{{path}}' says nothing of what the data is: {{file}} imports only 'zod' and '@newt-js/core' (its root, not an adapter's entry). Move what needs it out of it.",
      file: "'{{path}}' says nothing of what the data is: {{file}} imports only the module's value objects (attributes/), its contract also the module's fields, and other modules' DTO types (import type from the module's folder, its index.ts). How the module works stays out of it.",
      type: "'{{path}}' is another module: {{file}} takes only its DTO types, `import type`.",
    },
    schema: [],
  },
  create(context) {
    const root = rootOf(context)
    const place = modulePlace(context.filename, root)
    const fields = `${place?.module}.fields`
    if (!place || place.inside !== `${fields}.ts` && place.inside !== `${place.module}.contract.ts`) return {}
    const isContract = place.inside === `${place.module}.contract.ts`
    return importsOf((node, specifier) => {
      const path = resolved(context, specifier)
      if (path === null) {
        if (!PACKAGES.has(specifier)) context.report({ node, messageId: 'package', data: { path: specifier, file: place.inside } })
        return
      }
      const imported = modulePlace(path, root)
      const own = imported !== null && sameModule(imported, place)
      const allowed = imported && (own ? imported.inside.startsWith('attributes/') || isContract && imported.inside === fields : isModuleEntry(imported.inside))
      if (!allowed) {
        context.report({ node, messageId: 'file', data: { path: specifier, file: place.inside } })
        return
      }
      if (!own && !isTypeOnly(node)) context.report({ node, messageId: 'type', data: { path: specifier, file: place.inside } })
    })
  },
}
