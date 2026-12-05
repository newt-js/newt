/**
 * newt's block of AGENTS.md: that this is a newt backend, the few rules always in force, and where its guides are.
 * newt keeps it up to date between its markers; the rest of AGENTS.md is the project's own.
 */
export const AGENTS_BLOCK = `# newt

This backend is built with newt (\`@newt-js/core\`) on Bun. Before changing its code, read
[docs/newt/README.md](docs/newt/README.md): how to work, newt's commands, the layout, the rules and a guide per task.

- Make each piece with newt's command line (\`bunx newt <command>\`), never by hand, and do the "Next steps" it prints.
- Run \`bun run typecheck\`, \`bun run test\` and \`bun run lint\` after every change. All three must pass.
- Never turn a lint rule off: its message says what to write instead.`

/** What AGENTS.md has after newt's block when newt writes it: the project's own instructions, for its people to write. */
export const AGENTS_REST = `# This project

When asked to remember something about this project, write it here, below this heading, in AGENTS.md:
never inside newt's block, which newt rewrites, nor in an agent's private memory.

<!-- What this project is for, its words and the decisions taken: write here what agents should know of it. -->
`
