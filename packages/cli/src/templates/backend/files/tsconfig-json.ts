export const TSCONFIG_JSON = `${JSON.stringify({
  compilerOptions: {
    lib: ['ESNext'],
    target: 'ESNext',
    module: 'Preserve',
    moduleDetection: 'force',
    moduleResolution: 'bundler',
    types: ['bun'],
    allowImportingTsExtensions: true,
    verbatimModuleSyntax: true,
    noEmit: true,
    // Where tsc -b keeps what it checked: out of sight.
    incremental: true,
    tsBuildInfoFile: 'node_modules/.cache/tsc/tsconfig.tsbuildinfo',
    strict: true,
    skipLibCheck: true,
    noFallthroughCasesInSwitch: true,
    noUncheckedIndexedAccess: true,
    noImplicitOverride: true,
  },
  include: ['**/*.ts'],
  exclude: ['node_modules'],
}, null, 2)}\n`
