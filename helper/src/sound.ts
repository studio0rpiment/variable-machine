import { randomInt } from 'node:crypto'
import { existsSync } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { ROOT, WORKSPACE } from './config.ts'
import { broadcast, print } from './hub.ts'
import { runRecipe } from './pipeline.ts'
import { spawnStreamed } from './run.ts'
import { probeNetwork, status } from './status.ts'

/**
 * `sound`: Stable Audio 3 with adapters trained on a set of recordings (the
 * Sound Style card).
 *   sound get <small|medium>     Stability AI's code (pinned) and the model's files, into workspace/tools/stable-audio/ and workspace/hf
 *   sound folder <path>          use a copy of Stability's code that is already on this Mac
 *   sound make <set> "<prompt>"  a sound from your own words; with an adapter of the set, and without it for comparison
 *
 * A set (workspace/sounds/<set>/) holds recordings, adapters and examples, with
 * a manifest that says whose they are. It comes as a zip (unzip), never with
 * the repository. What `make` makes goes in workspace/sounds/<set>-made/.
 */

const COMMIT = '4007b6f2987bcb760626c2b4ae3e3541753984e9'
const HOME = path.join(WORKSPACE, 'tools', 'stable-audio')
const INFO = path.join(HOME, 'manifest.json')
const NAME = /^[a-z0-9][a-z0-9._-]{0,63}$/
const SIZES = ['small', 'medium'] as const
type Size = (typeof SIZES)[number]
/** What `get` downloads, in GB: the finished model, its audio compressor's decoder and the text encoder. */
const GB: Record<Size, number> = { small: 1.7, medium: 5.2 }

interface Info {
  /** the folder with Stability's MLX code (optimized/mlx) */
  code: string
  sizes: Size[]
}
interface Model {
  id: string
  name: string
  size: Size
  word?: string
  adapter?: string
}
interface SoundSet {
  name: string
  kind: string
  license: string
  credit?: string
  models: Model[]
}
interface Made {
  file: string
  prompt: string
  model: string
  modelName: string
  size: Size
  adapter: boolean
  strength?: number
  seed: number
  seconds: number
  /** the sounds of one command share it, so the page can put them side by side */
  take: string
  created: string
}

const json = async <T>(file: string): Promise<T | null> => {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8')) as T
  } catch {
    return null
  }
}

async function saveInfo(code: string, sizes: Size[]) {
  await fs.mkdir(HOME, { recursive: true })
  const m = { name: 'stable-audio', kind: 'tool', created: new Date().toISOString(), license: 'Stability AI Community License; Gemma Terms of Use (text encoder); code MIT', inputs: [`https://github.com/Stability-AI/stable-audio-3 @ ${COMMIT}`], command: ['sound', 'get', ...sizes], code, sizes }
  await fs.writeFile(INFO, JSON.stringify(m, null, 2) + '\n')
  broadcast({ type: 'workspace.changed', path: 'tools/stable-audio/manifest.json', kind: 'change' })
}

/** Stability's code runs with its own packages, apart from python/.venv: its own environment if it has one, or else one uv makes. */
function python(code: string) {
  const own = path.join(code, '.venv', 'bin', 'python')
  return existsSync(own) ? [own] : ['uv', 'run', '--no-project', '--python', '3.12', '--with-requirements', path.join(code, 'requirements.txt'), 'python']
}
const SCRIPT = path.join(ROOT, 'python', 'variable_machine', 'sound.py')
/** whole paths: Stability's code links to its weights, and a relative link would lead nowhere */
const ENV = { HF_HOME: path.join(WORKSPACE, 'hf'), PYTHONDONTWRITEBYTECODE: '1' }

/** The sizes whose files are all there. */
const present = (code: string) =>
  SIZES.filter((s) => (s === 'small' ? ['dit_sm-music_f16', 'same_s_decoder_f32'] : ['dit_medium_f16', 'same_l_decoder_f32']).concat('t5gemma_f16').every((f) => existsSync(path.join(code, 'models', 'mlx', `${f}.npz`))))

async function get(size: string): Promise<boolean> {
  if (!SIZES.includes(size as Size)) return print('usage: sound get <small|medium>'), false
  const had = await json<Info>(INFO)
  let code = had?.code && existsSync(path.join(had.code, 'scripts', 'sa3_mlx.py')) ? had.code : null
  if (code && present(code).includes(size as Size)) return await saveInfo(code, present(code)), print(`Stable Audio 3 ${size} is here already`), true
  if (status.online === false) return print('offline: this needs the internet; connect and run it again'), false
  print(`Stable Audio 3 ${size}, by Stability AI: about ${GB[size as Size]} GB from Hugging Face (stabilityai/stable-audio-3-optimized)`)
  print('  Stability AI Community License: https://stability.ai/community-license · Gemma Terms of Use: https://ai.google.dev/gemma/terms')
  if (!code) {
    const src = path.join(HOME, 'code')
    const tar = path.join(HOME, 'code.tar.gz')
    await fs.mkdir(src, { recursive: true })
    if (!(await spawnStreamed('curl', ['-fL', '--no-progress-meter', '-o', tar, `https://codeload.github.com/Stability-AI/stable-audio-3/tar.gz/${COMMIT}`]))) return print("couldn't get Stability's code"), false
    if (!(await spawnStreamed('tar', ['-xzf', tar, '-C', src, '--strip-components', '1']))) return false
    await fs.rm(tar)
    code = path.join(src, 'optimized', 'mlx')
  }
  const [cmd, ...rest] = python(code)
  const ok = await spawnStreamed(cmd, [...rest, SCRIPT, 'get', '--code', code, '--size', size], ENV)
  await saveInfo(code, present(code))
  await probeNetwork()
  print(ok ? `Stable Audio 3 ${size}: here` : 'the download stopped; run it again to finish')
  return ok
}

async function folder(given: string): Promise<boolean> {
  const at = path.resolve(given.replace(/^~(?=\/)/, process.env.HOME ?? '~'))
  const code = [at, path.join(at, 'optimized', 'mlx'), path.join(at, 'trainer', 'optimized', 'mlx')].find((p) => existsSync(path.join(p, 'scripts', 'sa3_mlx.py')))
  if (!code) return print(`no Stable Audio 3 code in ${given} (looked for optimized/mlx/scripts/sa3_mlx.py)`), false
  await saveInfo(code, present(code))
  print(`using Stable Audio 3 in ${code}: ${present(code).join(' and ') || 'no model files yet; sound get small'}`)
  return true
}

const USAGE = 'usage: sound make <set> "<prompt>" [--with <adapter|small|medium>] [--strength 0.5] [--seed n] [--seconds 30] [--compare]'

async function make(args: string[]): Promise<boolean> {
  const pos: string[] = []
  const o: Record<string, string> = {}
  let compare = false
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--compare') compare = true
    else if (['--with', '--strength', '--seed', '--seconds'].includes(args[i])) o[args[i].slice(2)] = args[++i] ?? ''
    else if (args[i].startsWith('--')) return print(`sound make: no ${args[i]}`), print(USAGE), false
    else pos.push(args[i])
  }
  const [name, prompt] = pos
  if (pos.length !== 2 || !NAME.test(name) || !prompt.trim() || prompt.length > 500) return print(USAGE), false
  const dir = path.join(WORKSPACE, 'sounds', name)
  const set = await json<SoundSet>(path.join(dir, 'manifest.json'))
  if (!set?.models) return print(`no workspace/sounds/${name}; put sounds-${name}.zip in workspace/shared, then: unzip sounds-${name}.zip`), false
  const model = o.with ? set.models.find((m) => m.id === o.with) : set.models.find((m) => m.adapter)
  if (!model || !(model.adapter || !model.word)) return print(`--with: one of ${set.models.filter((m) => m.adapter || !m.word).map((m) => m.id).join(', ')}`), false
  const strength = Number(o.strength ?? 0.5)
  const seconds = Number(o.seconds ?? 30)
  const seed = o.seed === undefined ? randomInt(1, 100000) : Number(o.seed)
  if (!(strength >= 0 && strength <= 1)) return print('--strength is from 0 to 1'), false
  if (!(seconds >= 5 && seconds <= 120)) return print('--seconds is from 5 to 120'), false
  if (!Number.isInteger(seed) || seed < 0 || seed > 2 ** 31 - 1) return print('--seed is a whole number'), false
  const info = await json<Info>(INFO)
  if (!info || !existsSync(info.code) || !present(info.code).includes(model.size)) return print(`Stable Audio 3 ${model.size} isn't here yet: sound get ${model.size}`), false

  const take = new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')
  const outDir = path.join(WORKSPACE, 'sounds', `${name}-made`)
  await fs.mkdir(outDir, { recursive: true })
  const adapter = model.adapter ? path.join(dir, model.adapter) : undefined
  const sounds: (Made & { adapterFile?: string })[] = []
  const add = (withAdapter: boolean) =>
    sounds.push({ file: `${take}-${withAdapter ? model.id : `${model.size}-no-adapter`}.wav`, prompt, model: withAdapter ? model.id : model.size, modelName: withAdapter ? model.name : `${model.size}, no adapter`, size: model.size, adapter: withAdapter, ...(withAdapter && { strength }), seed, seconds, take, created: new Date().toISOString() })
  if (adapter) add(true)
  if (!adapter || compare) add(false)
  const jobs = sounds.map((s) => ({
    size: s.size,
    // an adapter's word is what its captions began with
    prompt: s.adapter ? `${model.word}, ${name}, ${prompt}` : prompt,
    seed,
    seconds,
    out: path.join(outDir, s.file),
    ...(s.adapter && { adapter, strength }),
  }))
  const [cmd, ...rest] = python(info.code)
  return runRecipe({
    recipe: 'sound make',
    params: { set: name, prompt, model: model.id, seed },
    outputs: [`workspace/sounds/${name}-made`],
    steps: [
      { kind: 'spawn', argv: [cmd, ...rest, SCRIPT, 'make', '--code', info.code, '--jobs', JSON.stringify(jobs)], env: ENV },
      {
        kind: 'do',
        display: `write workspace/sounds/${name}-made/manifest.json`,
        run: async () => {
          const file = path.join(outDir, 'manifest.json')
          const was = await json<{ created: string; items: Made[] }>(file)
          const m = { name: `${name}-made`, kind: 'sounds-made', created: was?.created ?? new Date().toISOString(), license: `made with Stable Audio 3 (Stability AI Community License)${sounds.some((s) => s.adapter) ? ` and an adapter trained on ${name}: ${set.license}` : ''}`, inputs: [name], command: ['sound', 'make', name], items: [...(was?.items ?? []), ...sounds] }
          await fs.writeFile(file, JSON.stringify(m, null, 2) + '\n')
          broadcast({ type: 'workspace.changed', path: `sounds/${name}-made/manifest.json`, kind: 'change' })
        },
      },
    ],
  })
}

export async function soundCommand(args: string[]): Promise<boolean> {
  const [sub, ...rest] = args
  if (sub === 'get' && rest.length === 1) return get(rest[0])
  if (sub === 'folder' && rest.length === 1) return folder(rest[0])
  if (sub === 'make') return make(rest)
  print('usage: sound get <small|medium> | sound folder <path> | sound make <set> "<prompt>" …')
  return false
}
