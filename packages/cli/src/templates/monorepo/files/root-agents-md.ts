import { AGENTS_REST } from '../../backend/files/agents-md'

/** newt's block of the root's AGENTS.md: where each backend's AGENTS.md is, and the root's commands. The rest is the project's own. */
export const ROOT_AGENTS_BLOCK = `# newt

A monorepo of backends built with newt (\`@newt-js/core\`), on Bun. Each backend is a workspace with an AGENTS.md
of its own, and its guides in \`docs/newt/\`: read the backend's before changing it.
Run newt's commands in its folder, or from here with \`--backend <folder>\`.

- \`bun run test\`, \`bun run typecheck\`, \`bun run lint\`: each in every workspace. All three must pass.
- \`bun run dev\`: every backend, restarted on every change.
- \`bunx newt add backend <folder>\`: another backend. Before \`bun install\`, \`bunx @newt-js/cli\`.`

export const ROOT_AGENTS_REST = AGENTS_REST
