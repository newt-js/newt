import { join }                         from 'node:path'
import { default as ts }                from 'typescript'
// --------------------------------------------------------
import { CommandError }                 from '../../commands/command'
import type { CommandResult }           from '../../commands/command'
import type { ChangeOutcome }           from '../change-outcome'
import type { FileReport }              from '../change-outcome'
import type { Report }                  from '../change-outcome'
import type { AddClassMemberChange }    from '../code-changes/code-changes'
import type { AddObjectPropertyChange } from '../code-changes/code-changes'
import type { AddReturnedItemChange }   from '../code-changes/code-changes'
import type { AddTypePropertyChange }   from '../code-changes/code-changes'
import { addClassMember }               from '../code-changes/code-changes'
import { addObjectProperty }            from '../code-changes/code-changes'
import { addReturnedItem }              from '../code-changes/code-changes'
import { addTypeProperty }              from '../code-changes/code-changes'
import type { CompleteJsonChange }      from '../json-changes/json-changes'
import type { RemoveJsonKeyChange }     from '../json-changes/json-changes'
import { completeJson }                 from '../json-changes/json-changes'
import { removeJsonKey }                from '../json-changes/json-changes'
import { linted }                       from '../lint-fixes/lint-fixes'
import type { OpenUsedContextsChange }  from '../open-used-contexts/open-used-contexts'
import { openUsedContexts }             from '../open-used-contexts/open-used-contexts'
import type { OrderModulesChange }      from '../order-modules/order-modules'
import { orderModules }                 from '../order-modules/order-modules'
import type { AppendBlockChange }       from '../text-changes/text-changes'
import type { CompleteEnvChange }       from '../text-changes/text-changes'
import type { CreateChange }            from '../text-changes/text-changes'
import type { EnsureBlockChange }       from '../text-changes/text-changes'
import type { EnsureLinesChange }       from '../text-changes/text-changes'
import type { InsertLinesChange }       from '../text-changes/text-changes'
import type { RemoveUnchangedChange }   from '../text-changes/text-changes'
import type { ReplaceLineChange }       from '../text-changes/text-changes'
import { appendBlock }                  from '../text-changes/text-changes'
import { completeEnv }                  from '../text-changes/text-changes'
import { createFile }                   from '../text-changes/text-changes'
import { ensureBlock }                  from '../text-changes/text-changes'
import { ensureLines }                  from '../text-changes/text-changes'
import { insertLines }                  from '../text-changes/text-changes'
import { removeUnchanged }              from '../text-changes/text-changes'
import { replaceLine }                  from '../text-changes/text-changes'
import type { VirtualFiles }            from '../virtual-files/virtual-files'
import { virtualFiles }                 from '../virtual-files/virtual-files'
import type { WireModuleChange }        from '../wire-module/wire-module'
import { wireModule }                   from '../wire-module/wire-module'
import type { WirePagesChange }         from '../wire-pages/wire-pages'
import { wirePages }                    from '../wire-pages/wire-pages'
import { writeFiles }                   from '../write-files/write-files'

export type FileChange =
  | CreateChange
  | CompleteJsonChange
  | EnsureLinesChange
  | EnsureBlockChange
  | RemoveUnchangedChange
  | RemoveJsonKeyChange
  | CompleteEnvChange
  | InsertLinesChange
  | ReplaceLineChange
  | AddClassMemberChange
  | AddObjectPropertyChange
  | AppendBlockChange
  | OrderModulesChange
  | WireModuleChange
  | AddTypePropertyChange
  | AddReturnedItemChange
  | OpenUsedContextsChange
  | WirePagesChange

export function applyChange(change: FileChange, files: VirtualFiles): Promise<ChangeOutcome> {
  switch (change.action) {
    case 'create': return createFile(change, files)
    case 'complete-json': return completeJson(change.path, change.values, files, change.sorted)
    case 'ensure-lines': return ensureLines(change, files)
    case 'ensure-block': return ensureBlock(change, files)
    case 'remove-unchanged': return removeUnchanged(change, files)
    case 'remove-json-key': return removeJsonKey(change, files)
    case 'complete-env': return completeEnv(change, files)
    case 'insert-lines': return insertLines(change, files)
    case 'replace-line': return replaceLine(change, files)
    case 'add-class-member': return addClassMember(change, files)
    case 'add-object-property': return addObjectProperty(change, files)
    case 'append-block': return appendBlock(change, files)
    case 'order-modules': return orderModules(change.path, files)
    case 'wire-module': return wireModule(change, files)
    case 'add-type-property': return addTypeProperty(change, files)
    case 'add-returned-item': return addReturnedItem(change, files)
    case 'open-used-contexts': return openUsedContexts(change, files)
    case 'wire-pages': return wirePages(change, files)
  }
}

/** Makes a command's changes in memory, then writes them all, or none when one cannot be made; with `dryRun`, only says what they would do. */
export async function applyResult(result: CommandResult, cwd: string, dryRun: boolean): Promise<Report> {
  const files = virtualFiles(cwd)
  const reports: FileReport[] = []
  const warnings: string[] = []
  const failures: string[] = []
  for (const change of result.changes) {
    const { warnings: changeWarnings, failed, ...outcome } = await applyChange(change, files)
    reports.push({ path: change.path, ...outcome })
    if (failed) failures.push(...changeWarnings)
    else warnings.push(...changeWarnings)
  }
  for (const [path, content] of files.changed()) {
    if (content !== null && /(?<!\.d)\.ts$/.test(path)) await files.write(path, linted(path, (await files.read(path))!))
  }
  for (const [path, content] of files.changed()) {
    const before = await Bun.file(join(cwd, path)).text().catch(() => null)
    if (syntaxErrors(path, content) > syntaxErrors(path, before)) failures.push(`newt's change would leave ${path} with syntax errors: tell newt's authors, and make it by hand`)
  }
  if (failures.length > 0) {
    throw new CommandError(`newt wrote nothing, since its changes go together and some cannot be made:\n${failures.map(failure => `- ${failure}`).join('\n')}`)
  }
  await writeFiles(cwd, files.changed(), dryRun)
  return { dryRun, files: mergedReports(reports), warnings: [...warnings, ...result.warnings ?? []], nextSteps: result.nextSteps ?? [] }
}

const RANK: Record<FileReport['status'], number> = { skipped: 0, updated: 1, created: 2, removed: 3 }

/** One report per file, in the order each first comes: what was done to it most, created over updated; a file skipped for not being there is left out. */
function mergedReports(reports: FileReport[]): FileReport[] {
  const byPath = new Map<string, FileReport>()
  for (const report of reports) {
    const known = byPath.get(report.path)
    if (!known || report.status === 'removed' || RANK[report.status] > RANK[known.status]) byPath.set(report.path, report)
  }
  return [...byPath.values()].filter(report => !(report.status === 'skipped' && report.note === 'not there'))
}

/** How many syntax errors a .ts or .tsx file has; 0 for other files. */
function syntaxErrors(path: string, text: string | null): number {
  if (text === null || !/\.tsx?$/.test(path)) return 0
  return ts.transpileModule(text, { fileName: path, reportDiagnostics: true }).diagnostics?.length ?? 0
}
