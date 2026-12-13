import type { FileChange }    from '../../commands/command'
import type { ChangeOutcome } from '../change-outcome'
import { addClassMember }     from '../code-changes/code-changes'
import { addObjectProperty }  from '../code-changes/code-changes'
import { addReturnedItem }    from '../code-changes/code-changes'
import { addTypeProperty }    from '../code-changes/code-changes'
import { completeJson }       from '../json-changes/json-changes'
import { removeJsonKey }      from '../json-changes/json-changes'
import { openUsedContexts }   from '../open-used-contexts/open-used-contexts'
import { orderModules }       from '../order-modules/order-modules'
import { appendBlock }        from '../text-changes/text-changes'
import { completeEnv }        from '../text-changes/text-changes'
import { createFile }         from '../text-changes/text-changes'
import { ensureBlock }        from '../text-changes/text-changes'
import { ensureLines }        from '../text-changes/text-changes'
import { insertLines }        from '../text-changes/text-changes'
import { removeUnchanged }    from '../text-changes/text-changes'
import { replaceLine }        from '../text-changes/text-changes'
import type { VirtualFiles }  from '../virtual-files/virtual-files'
import { wireModule }         from '../wire-module/wire-module'

export function applyChange(change: FileChange, files: VirtualFiles): Promise<ChangeOutcome> {
  switch (change.action) {
    case 'create': return createFile(change, files)
    case 'complete-json': return completeJson(change.path, change.values, files)
    case 'ensure-lines': return ensureLines(change.path, change.lines, files)
    case 'ensure-block': return ensureBlock(change, files)
    case 'remove-unchanged': return removeUnchanged(change, files)
    case 'remove-json-key': return removeJsonKey(change, files)
    case 'complete-env': return completeEnv(change.path, change.variables, files)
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
  }
}
