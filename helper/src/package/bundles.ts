import path from 'node:path'
import type { BuildOptions } from 'esbuild'

/**
 * How `package` bundles the scripts it puts in a packaged model, kept in one
 * place: Variable Machine bundles them when it packages (package/index.ts); a
 * project's own copy has them bundled ahead by scripts/build-project.ts.
 */
export const BUNDLES: Record<'ask.js' | 'research.js', BuildOptions> = {
  /** ask.js: the runner and the ask function, in one file that works in a page, in Node and on the command line */
  'ask.js': {
    entryPoints: [path.join(import.meta.dirname, 'ask.ts')],
    bundle: true,
    format: 'iife',
    globalName: 'askTable',
    platform: 'neutral',
    target: 'es2020',
    external: ['fs', 'path', 'dgram', 'buffer'],
    legalComments: 'none',
    banner: { js: '/* ask.js, made by Variable Machine: question → Ollama → query → runner → answer. See README.md. The query format is described in the runner below (tableQuery). */' },
    footer: { js: "if (typeof module === 'object' && module.exports) { module.exports = askTable; if (require.main === module) askTable.cli(process.argv.slice(2), __dirname).catch((e) => { console.error(e.message); process.exit(1) }) }" },
  },
  /** research.js: the research bot's whole loop for Node, with the search code (shared/research.ts) */
  'research.js': {
    entryPoints: [path.join(import.meta.dirname, 'research.ts')],
    bundle: true,
    format: 'cjs',
    platform: 'node',
    target: 'node20',
    legalComments: 'none',
    banner: { js: '#!/usr/bin/env node\n/* research.js, made by Variable Machine: topic → searches → real papers and posts → the judge → a reading list. See README.md. */' },
  },
}
