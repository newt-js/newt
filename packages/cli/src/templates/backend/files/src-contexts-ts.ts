export const SRC_CONTEXTS_TS = `import type { DataPlace, Platform } from '@newt-js/core/application'
import type { ContextToRun } from '@newt-js/core/http'

export async function openContexts(
  platform: Platform,
  place: DataPlace,
): Promise<ContextToRun[]> {
  return []
}
`
