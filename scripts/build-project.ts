/**
 * A project's own copy, to share: the Transversal Research Engine (the research bot), the latent
 * image, the dream cards, Mawazo's model or the sound style, without the rest of Variable Machine.
 *
 *   npm run build:project -- latent          one project
 *   npm run build:project -- all             all five
 *
 * Each goes into dist/<folder>/ and dist/<folder>-<version>.zip:
 *
 *   <Name>.command       double-click to start it (it runs helper/start.command)
 *   helper/helper.mjs    the helper in one file: the shared commands and this project's own
 *   ui/dist/             the page, built, opening straight into the project's walkthrough
 *   python/              the training tools, with only the Python this project runs
 *   workspace/           empty but for its README and the examples
 *
 * The copy needs no npm: Node runs the helper as it is. It still needs Ollama,
 * Node and uv, and installs Python and MLX the first time, as Variable Machine does.
 * It runs on its own port, so it can run beside Variable Machine, and keeps its
 * own workspace; downloaded models are shared if a models folder is chosen.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { build } from 'esbuild'
import { BUNDLES } from '../helper/src/package/bundles.ts'

const ROOT = path.resolve(import.meta.dirname, '..')
const DIST = path.join(ROOT, 'dist')

interface Project {
  /** the name on the launcher, the page and the window */
  name: string
  /** the folder and zip name */
  folder: string
  /** the walkthroughs it opens (VARIABLE_MACHINE_PROJECT) */
  walkthroughs: string
  port: number
  /** Python modules beyond the shared ones */
  python: string[]
  /** the image tools' onnxruntime, for the image segmentation tab */
  imageTools: boolean
  about: string
  /** a section of its own for the README, after how to start it */
  note?: string
}

const PROJECTS: Record<string, Project> = {
  research: {
    name: 'Transversal Research Engine',
    folder: 'transversal-research-engine',
    walkthroughs: 'research,endometriosis',
    port: 4821,
    python: [],
    imageTools: false,
    about: 'searches the humanities (with the social sciences), the sciences and technology together for papers, archives, newspapers, patents and posts on your topic, and trains a small model of your own to judge which are relevant; the judge can be packaged to use in another project',
  },
  latent: {
    name: 'Latent Image',
    folder: 'latent-image',
    walkthroughs: 'latent',
    port: 4822,
    python: ['latent.py'],
    imageTools: true,
    about: 'makes the latent image of a collection of pictures (what a person keeps), measures each picture against it, and makes an installation page, the room, where a visitor chooses pictures and sees their latent image',
  },
  dream: {
    name: 'Dream Cards',
    folder: 'dream-cards',
    walkthroughs: 'dream,dream-trained',
    port: 4823,
    // the dream cards draw with the latent image's Kandinsky, and can train a style on it; SigLIP (mood.py) finds each card's words
    python: ['latent.py', 'mood.py', 'dream.py'],
    imageTools: true,
    about: 'a dream installation: a deck of cards, a reading of each combination from your guide texts, and drawings of it; in the trained version you train the reader yourself',
  },
  mawazo: {
    name: 'Mawazo',
    folder: 'mawazo',
    walkthroughs: 'mawazo',
    port: 4824,
    // steering, training and preference training are all shared Python
    python: [],
    imageTools: false,
    about: "makes the model behind Mawazo, a desktop widget and a website that help creative people find ideas when they are stuck: a small language model, running in Ollama on the person's own computer, steered and trained to ask one question back, offer three directions, and give the website image-search terms",
  },
  sound: {
    name: 'Sound Style',
    folder: 'sound-style',
    walkthroughs: 'sound',
    port: 4825,
    // sound.py drives Stability AI's own code, which `sound get` downloads with the model
    python: ['sound.py'],
    imageTools: false,
    about: 'makes new sounds from your words with Stable Audio 3, a diffusion model by Stability AI, and adapters trained on one song: you hear the recordings, see how each adapter was trained, compare the results clip by clip, then write your own prompt, with a slider for every setting',
    note: `## What it needs

- **A set:** the song, its adapters and the examples, in one zip (\`sounds-aveu.zip\`). It belongs to its musicians and isn't in this download. Put it in \`workspace/shared\`; the page's first step unzips it. Without it, the page can't make sounds.
- **The model:** the page downloads Stable Audio 3 when you ask it to: 1.9 GB for the small model, 6.9 GB for the medium. By downloading it you accept the [Stability AI Community License](https://stability.ai/community-license), and the [Gemma Terms of Use](https://ai.google.dev/gemma/terms) for its text encoder. Powered by Stability AI.

It doesn't train on your own recordings yet: the adapters come with the set, already trained.
`,
  },
}

/** Python every copy keeps: training, preference training, export, reading PDFs. Voice and image moods stay in Variable Machine. */
const PYTHON_SHARED = ['__init__.py', 'dpo.py', 'gguf_export.py', 'merge_adapters.py', 'pdf_text.py', 'vlm_export.py', 'vlm_train.py']
/** The onnxruntime files the image tools load (ui/src/look/tools.ts), not the whole 135MB package. */
const ORT_FILES = ['ort.webgpu.min.mjs', 'ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm']

const run = (cmd: string, args: string[], opts: { cwd?: string; env?: NodeJS.ProcessEnv } = {}) => {
  console.log(`▸ ${cmd} ${args.join(' ')}`)
  execFileSync(cmd, args, { stdio: 'inherit', cwd: opts.cwd ?? ROOT, env: { ...process.env, ...opts.env } })
}
const copy = (from: string, to: string) => {
  fs.mkdirSync(path.dirname(to), { recursive: true })
  fs.cpSync(from, to, { recursive: true, filter: (src) => !/(\/\.venv|__pycache__|\.DS_Store)/.test(src) })
}

function version(): string {
  try {
    return execFileSync('git', ['describe', '--tags', '--always'], { cwd: ROOT, encoding: 'utf8' }).trim()
  } catch {
    return 'dev'
  }
}

async function buildProject(id: string) {
  const p = PROJECTS[id]
  const v = version()
  const out = path.join(DIST, p.folder)
  console.log(`\n${p.name} ${v} → dist/${p.folder}/`)
  fs.rmSync(out, { recursive: true, force: true })
  fs.mkdirSync(out, { recursive: true })

  // the helper: one file, with the shared commands and this project's own (helper/src/builtFor.ts)
  const define = { 'process.env.VM_BUILT_FOR': JSON.stringify(id) }
  const helper = await build({
    entryPoints: [path.join(ROOT, 'helper/src/index.ts')],
    outfile: path.join(out, 'helper/helper.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    define,
    // only Variable Machine builds packages' scripts at run time; a copy has them made below
    external: ['esbuild'],
    // ws and chokidar are CommonJS: they need require
    banner: { js: `// ${p.name} ${v}: the helper, made by scripts/build-project.ts from Variable Machine's helper/src.\nimport { createRequire as __vmRequire } from 'node:module'; const require = __vmRequire(import.meta.url);` },
    legalComments: 'none',
    metafile: true,
    logLevel: 'warning',
  })
  const modules = Object.keys(helper.metafile.inputs).filter((f) => f.startsWith('helper/src/')).length
  console.log(`  helper/helper.mjs: ${modules} helper modules`)

  // what `package` writes into a packaged model: bundled now, since the copy has no esbuild
  for (const [file, opts] of Object.entries(BUNDLES)) await build({ ...opts, outfile: path.join(out, 'helper', file), logLevel: 'warning' })

  // the page, opening straight into the project's walkthroughs
  run('npx', ['vite', 'build', '--outDir', path.join(out, 'ui/dist'), '--emptyOutDir', '--logLevel', 'warn'], {
    cwd: path.join(ROOT, 'ui'),
    env: { VITE_VM_PROJECT: p.walkthroughs, VITE_VM_NAME: p.name },
  })
  const index = path.join(out, 'ui/dist/index.html')
  fs.writeFileSync(index, fs.readFileSync(index, 'utf8').replace(/<title>[^<]*<\/title>/, `<title>${p.name}</title>`))

  if (p.imageTools) for (const f of ORT_FILES) copy(path.join(ROOT, 'node_modules/onnxruntime-web/dist', f), path.join(out, 'node_modules/onnxruntime-web/dist', f))

  // Python: the project file and lock (every extra stays listed; each installs only when first used), and only these modules
  for (const f of ['pyproject.toml', 'uv.lock']) copy(path.join(ROOT, 'python', f), path.join(out, 'python', f))
  for (const f of [...PYTHON_SHARED, ...p.python]) copy(path.join(ROOT, 'python/variable_machine', f), path.join(out, 'python/variable_machine', f))

  copy(path.join(ROOT, 'workspace/README.md'), path.join(out, 'workspace/README.md'))
  copy(path.join(ROOT, 'workspace/examples'), path.join(out, 'workspace/examples'))
  copy(path.join(ROOT, 'LICENSE'), path.join(out, 'LICENSE'))
  copy(path.join(ROOT, 'scripts/app-icon.icns'), path.join(out, 'scripts/app-icon.icns'))
  fs.writeFileSync(path.join(out, '.vm-version'), `${v}\n`)

  // the launcher: Variable Machine's, started under the project's name, port and walkthroughs
  copy(path.join(ROOT, 'Variable Machine.command'), path.join(out, 'helper/start.command'))
  const launcher = path.join(out, `${p.name}.command`)
  fs.writeFileSync(
    launcher,
    `#!/bin/bash
# ${p.name}: double-click this file to start it.
#
# It opens in Terminal, checks this Mac, installs the training tools the first
# time, starts Ollama and ${p.name}, and opens http://localhost:${p.port} in your browser.
# To stop it, close this Terminal window (or press ctrl-C).
#
# ${p.name} is one project from Variable Machine (https://variablemachine.orpiment.studio),
# on its own. Everything it makes stays in the workspace folder beside this file.

HERE="$(cd "$(dirname "$0")" && pwd)"
export VARIABLE_MACHINE_HOME="$HERE"
export VARIABLE_MACHINE_NAME="${p.name}"
export VARIABLE_MACHINE_PROJECT="${p.walkthroughs}"
export VARIABLE_MACHINE_PORT="\${VARIABLE_MACHINE_PORT:-${p.port}}"
exec "$HERE/helper/start.command"
`,
  )
  fs.chmodSync(launcher, 0o755)
  fs.chmodSync(path.join(out, 'helper/start.command'), 0o755)

  fs.writeFileSync(
    path.join(out, 'README.md'),
    `# ${p.name}

${p.name} ${p.about}.

It is one project from [Variable Machine](https://variablemachine.orpiment.studio), on its own: the same walkthrough, with only what this project uses. Version ${v}.

## Start it

1. You need a Mac with Apple Silicon (M1 or later) and macOS 14 or later, with [Ollama](https://ollama.com/download) and [Node](https://nodejs.org) 22 or later installed.
2. Double-click **${p.name}.command**. The first time, macOS may ask whether to open it: open System Settings → Privacy & Security and press *Open Anyway*.
3. It opens in Terminal, installs the training tools the first time (Python and MLX, a few minutes), and opens http://localhost:${p.port} in your browser.

Leave the Terminal window open while you use it; close it to stop.

${p.note ? `${p.note}\n` : ''}## What it keeps

Everything you make stays in the \`workspace\` folder beside this file, on this computer. Models are downloaded into it too, unless you choose a models folder that every copy shares: type \`models folder <path>\` in the page's terminal.

## License

PolyForm Noncommercial 1.0.0: see LICENSE.
`,
  )

  const zip = path.join(DIST, `${p.folder}-${v}.zip`)
  fs.rmSync(zip, { force: true })
  run('ditto', ['-c', '-k', '--keepParent', out, zip])
  const mb = (fs.statSync(zip).size / 1e6).toFixed(1)
  console.log(`  dist/${path.basename(zip)}: ${mb} MB`)
}

const which = process.argv[2]
const ids = which === 'all' ? Object.keys(PROJECTS) : which && PROJECTS[which] ? [which] : null
if (!ids) {
  console.log(`npm run build:project -- <${Object.keys(PROJECTS).join('|')}|all>`)
  process.exit(1)
}
for (const id of ids) await buildProject(id)
