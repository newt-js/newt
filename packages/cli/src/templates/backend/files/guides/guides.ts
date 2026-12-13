import type { Stores }         from '../../../stores/stores'
import { contextsMd }          from './contexts-md'
import { dataMd }              from './data-md'
import { FRONT_MD }            from './front-md'
import { HTTP_MD }             from './http-md'
import { LINT_MD }             from './lint-md'
import { MODULES_MD }          from './modules-md'
import { MODULES_TOGETHER_MD } from './modules-together-md'
import { PAGES_MD }            from './pages-md'
import { readmeMd }            from './readme-md'
import { testingMd }           from './testing-md'

/** docs/newt/: its README, which AGENTS.md sends agents to, and the guides it links to, each for one kind of task, by their path in the backend. */
export function guides(stores: Stores): Record<string, string> {
  return {
    'docs/newt/README.md': readmeMd(stores),
    'docs/newt/modules.md': MODULES_MD,
    'docs/newt/data.md': dataMd(stores),
    'docs/newt/modules-together.md': MODULES_TOGETHER_MD,
    'docs/newt/http.md': HTTP_MD,
    'docs/newt/pages.md': PAGES_MD,
    'docs/newt/testing.md': testingMd(stores),
    'docs/newt/contexts.md': contextsMd(stores),
    'docs/newt/lint.md': LINT_MD,
    'docs/newt/front.md': FRONT_MD,
  }
}
