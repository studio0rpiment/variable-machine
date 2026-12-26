import { randomInt } from 'node:crypto'
import { existsSync } from 'node:fs'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { ROOT, WORKSPACE } from './config.ts'
import { broadcast, print } from './hub.ts'
import { runRecipe } from './pipeline.ts'
import { spawnStreamed } from './run.ts'
import { probeNetwork, status } from './status.ts'

/**
 * `sound`: Stable Audio 3 with adapters trained on a set of recordings (the
 * Sound Style card).
 *   sound add <set> <file|folder> …            your own recordings, one song or many, into a set
 *   sound describe <set> <song> "<words>"      what a song is, in words: what the adapter will answer to
 *   sound remove <set> <song>                  a song out of the set, to the Trash
 *   sound train <set> [--size small]           one adapter, trained on all the set's songs (or --songs a,b)
 *   sound get <small|medium> [--training]      Stability AI's code (pinned) and the model's files, into workspace/tools/stable-audio/ and workspace/hf
 *   sound folder <path>          use a copy of Stability's code that is already on this Mac
 *   sound make <set> "<prompt>"  a sound from your own words; with an adapter of the set, and without it for comparison
 *
 * A set (workspace/sounds/<set>/) holds recordings, adapters and examples, with
 * a manifest that says whose they are. It comes as a zip (unzip), never with
 * the repository; a set of your own is made by `add`. What `make` makes goes in
 * workspace/sounds/<set>-made/.
 */

const COMMIT = '4007b6f2987bcb760626c2b4ae3e3541753984e9'
const HOME = path.join(WORKSPACE, 'tools', 'stable-audio')
const INFO = path.join(HOME, 'manifest.json')
const NAME = /^[a-z0-9][a-z0-9._-]{0,63}$/
const SIZES = ['small', 'medium'] as const
type Size = (typeof SIZES)[number]
/** What `get` downloads, in GB: the finished model, both halves of its audio compressor and the text encoder. */
const GB: Record<Size, number> = { small: 1.9, medium: 6.9 }
/** The base model, which adapters are trained on, in GB. */
const BASE_GB: Record<Size, number> = { small: 0.9, medium: 2.9 }

interface Info {
  /** the folder with Stability's MLX code (optimized/mlx) */
  code: string
  sizes: Size[]
  /** the sizes whose base model is here too, so adapters can be trained */
  training?: Size[]
}
interface Model {
  id: string
  name: string
  size: Size
  word?: string
  adapter?: string
  trainedOn?: string
  about?: string
  clips?: number
  steps?: number
  minutes?: number
}
/** A song in a set of your own: the copy, and the words for what it is. */
interface Song {
  id: string
  file: string
  name: string
  seconds: number
  words: string
}
interface SoundSet {
  name: string
  kind: string
  license: string
  credit?: string
  models: Model[]
  /** your own set: made here by sound add */
  own?: boolean
  songs?: Song[]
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
  /** the options as they were typed, so the page can set its sliders to them again */
  params: Record<string, string>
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

async function saveInfo(code: string) {
  const sizes = present(code)
  await fs.mkdir(HOME, { recursive: true })
  const m = { name: 'stable-audio', kind: 'tool', created: new Date().toISOString(), license: 'Stability AI Community License; Gemma Terms of Use (text encoder); code MIT', inputs: [`https://github.com/Stability-AI/stable-audio-3 @ ${COMMIT}`], command: ['sound', 'get', ...sizes], code, sizes, training: trainable(code) }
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
  SIZES.filter((s) => (s === 'small' ? ['dit_sm-music_f16', 'same_s_decoder_f32', 'same_s_encoder_f32'] : ['dit_medium_f16', 'same_l_decoder_f32', 'same_l_encoder_f32']).concat('t5gemma_f16').every((f) => existsSync(path.join(code, 'models', 'mlx', `${f}.npz`))))

/** The sizes an adapter can be trained for here: the base model as well as the rest. */
const trainable = (code: string) => present(code).filter((s) => existsSync(path.join(code, 'models', 'mlx', `dit_${s === 'small' ? 'sm-music' : 'medium'}-base_f16.npz`)))

async function get(size: string, training: boolean): Promise<boolean> {
  if (!SIZES.includes(size as Size)) return print('usage: sound get <small|medium> [--training]'), false
  const had = await json<Info>(INFO)
  let code = had?.code && existsSync(path.join(had.code, 'scripts', 'sa3_mlx.py')) ? had.code : null
  const has = !!code && present(code).includes(size as Size)
  if (code && (training ? trainable(code) : present(code)).includes(size as Size)) return await saveInfo(code), print(`Stable Audio 3 ${size} is here already`), true
  if (status.online === false) return print('offline: this needs the internet; connect and run it again'), false
  const gb = (has ? 0 : GB[size as Size]) + (training ? BASE_GB[size as Size] : 0)
  print(`Stable Audio 3 ${size}${training ? ', with its base model for training' : ''}, by Stability AI: about ${gb.toFixed(1)} GB from Hugging Face (stabilityai/stable-audio-3-optimized)`)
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
  const ok = await spawnStreamed(cmd, [...rest, SCRIPT, 'get', '--code', code, '--size', size, ...(training ? ['--training'] : [])], ENV)
  await saveInfo(code)
  await probeNetwork()
  print(ok ? `Stable Audio 3 ${size}: here` : 'the download stopped; run it again to finish')
  return ok
}

async function folder(given: string): Promise<boolean> {
  const at = path.resolve(given.replace(/^~(?=\/)/, process.env.HOME ?? '~'))
  const code = [at, path.join(at, 'optimized', 'mlx'), path.join(at, 'trainer', 'optimized', 'mlx')].find((p) => existsSync(path.join(p, 'scripts', 'sa3_mlx.py')))
  if (!code) return print(`no Stable Audio 3 code in ${given} (looked for optimized/mlx/scripts/sa3_mlx.py)`), false
  await saveInfo(code)
  print(`using Stable Audio 3 in ${code}: ${present(code).join(' and ') || 'no model files yet; sound get small'}`)
  return true
}

/** Recordings macOS can read (afconvert). */
const AUDIO = /\.(wav|aiff?|flac|mp3|m4a|caf)$/i
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/
const slug = (s: string) => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'song'
const setDir = (name: string) => path.join(WORKSPACE, 'sounds', name)
const readSet = (name: string) => json<SoundSet & Record<string, unknown>>(path.join(setDir(name), 'manifest.json'))

async function writeSet(name: string, m: SoundSet & Record<string, unknown>) {
  // the page plays a set's originals: here, its songs
  m.originals = (m.songs ?? []).map((s) => ({ file: s.file, name: s.name, about: s.words, used: '' }))
  m.inputs = (m.songs ?? []).map((s) => s.name)
  await fs.mkdir(setDir(name), { recursive: true })
  await fs.writeFile(path.join(setDir(name), 'manifest.json'), JSON.stringify(m, null, 2) + '\n')
  broadcast({ type: 'workspace.changed', path: `sounds/${name}/manifest.json`, kind: 'change' })
}

/** A set of your own, or why not. */
async function ownSet(name: string) {
  const m = await readSet(name)
  if (!m) return print(`no workspace/sounds/${name}; make it with: sound add ${name} <file or folder>`), null
  if (!m.own) return print(`${name} came as it is and can't be changed; make a set of your own: sound add <new name> <file or folder>`), null
  return m
}

/** The recordings a path leads to: a file, or every one in a folder. In the workspace, or anywhere on this Mac by its whole path. */
async function recordings(given: string): Promise<string[]> {
  const at = path.resolve(WORKSPACE, given.replace(/^~(?=\/)/, os.homedir()).replace(/^workspace\//, ''))
  const st = await fs.stat(at).catch(() => null)
  if (!st) return print(`nothing at ${given}`), []
  if (!st.isDirectory()) return AUDIO.test(at) ? [at] : (print(`${path.basename(at)} isn't a recording this can read (wav, aiff, flac, mp3, m4a)`), [])
  return (await fs.readdir(at)).filter((f) => AUDIO.test(f) && !f.startsWith('.')).sort().map((f) => path.join(at, f))
}

async function add(name: string, given: string[]): Promise<boolean> {
  if (!ID.test(name ?? '') || name.endsWith('-made') || !given.length) return print('usage: sound add <set> <file or folder> …   (a set name is lowercase letters, digits and -)'), false
  const had = await readSet(name)
  if (had && !had.own) return !!(await ownSet(name))
  const files = (await Promise.all(given.map(recordings))).flat()
  if (!files.length) return print('no recordings there'), false
  const m = had ?? { name, kind: 'sounds', created: new Date().toISOString(), title: name, credit: '', license: 'your own recordings', own: true, command: ['sound', 'add', name], parts: [], captions: [], groups: [], models: SIZES.map((s) => ({ id: s, name: `${s}, no adapter`, size: s })), songs: [] as Song[] }
  const songs = (m.songs ??= [])
  await fs.mkdir(path.join(setDir(name), 'songs'), { recursive: true })
  let added = 0
  for (const f of files) {
    const title = path.basename(f).replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'song'
    let id = slug(title)
    for (let n = 2; songs.some((s) => s.id === id); n++) id = `${slug(title)}-${n}`
    const file = `songs/${id}.flac`
    const out = path.join(setDir(name), file)
    // a copy at the rate the model works at; the recording itself is only read
    if (!(await spawnStreamed('afconvert', ['-f', 'flac', '-d', 'flac@44100', '-c', '2', f, out]))) {
      print(`  couldn't read ${path.basename(f)}; left out`)
      await fs.rm(out, { force: true })
      continue
    }
    const seconds = await duration(out)
    songs.push({ id, file, name: title, seconds, words: '' })
    added++
    print(`  ${title}: ${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`)
    // the page's upload was only a way in: the set has its copy now
    if (path.dirname(f) === path.join(WORKSPACE, 'uploads', 'recordings')) await fs.rm(f)
    await writeSet(name, m)
  }
  print(added ? `  ◂ workspace/sounds/${name}: ${songs.length} ${songs.length === 1 ? 'song' : 'songs'}` : 'nothing was added')
  return added > 0
}

/** A FLAC file's length: its first block says how many samples it has, and how many a second. */
async function duration(file: string): Promise<number> {
  const h = await fs.open(file)
  const b = Buffer.alloc(26)
  await h.read(b, 0, 26, 0).finally(() => h.close())
  const rate = (b[18] << 12) | (b[19] << 4) | (b[20] >> 4)
  return rate ? ((b[21] & 15) * 2 ** 32 + b.readUInt32BE(22)) / rate : 0
}

async function describe(args: string[]): Promise<boolean> {
  const [name, id, words] = args
  if (args.length !== 3 || !ID.test(name) || words.length > 300) return print('usage: sound describe <set> <song> "<what it is: style, instruments, voice, tempo, mood>"'), false
  const m = await ownSet(name)
  const song = m?.songs?.find((s) => s.id === id)
  if (!m) return false
  if (!song) return print(`no song ${id} in ${name}: ${(m.songs ?? []).map((s) => s.id).join(', ')}`), false
  song.words = words.replace(/\s+/g, ' ').trim()
  await writeSet(name, m)
  print(`  ${song.name}: ${song.words}`)
  return true
}

async function remove(args: string[]): Promise<boolean> {
  const [name, id] = args
  if (args.length !== 2 || !ID.test(name)) return print('usage: sound remove <set> <song>'), false
  const m = await ownSet(name)
  const song = m?.songs?.find((s) => s.id === id)
  if (!m) return false
  if (!song) return print(`no song ${id} in ${name}`), false
  const to = path.join(os.homedir(), '.Trash', `${id} (variable machine ${name}, ${new Date().toISOString().slice(0, 19).replace('T', ' ')}).flac`)
  try {
    await fs.rename(path.join(setDir(name), song.file), to)
  } catch {
    // on another disk a move is a copy and a real delete: don't
    return print(`couldn't move ${song.file} to the Trash; nothing was removed`), false
  }
  m.songs = m.songs!.filter((s) => s !== song)
  await writeSet(name, m)
  print(`  ◂ ${song.name} → Trash. Adapters already trained on it stay as they are.`)
  return true
}

async function train(args: string[]): Promise<boolean> {
  const usage = 'usage: sound train <set> [--size small|medium] [--songs a,b,c] [--steps 1000]'
  const [name, ...rest] = args
  const o: Record<string, string> = {}
  for (let i = 0; i < rest.length; i += 2) {
    if (!['--size', '--songs', '--steps'].includes(rest[i]) || !rest[i + 1]) return print(usage), false
    o[rest[i].slice(2)] = rest[i + 1]
  }
  const size = (o.size ?? 'small') as Size
  const steps = Number(o.steps ?? 1000)
  if (!ID.test(name ?? '') || !SIZES.includes(size) || !Number.isInteger(steps) || steps < 10 || steps > 10000) return print(usage), false
  const m = await ownSet(name)
  if (!m) return false
  const all = m.songs ?? []
  const wanted = o.songs?.split(',')
  const missing = wanted?.filter((id) => !all.some((s) => s.id === id)) ?? []
  if (missing.length) return print(`no ${missing.join(', ')} in ${name}: ${all.map((s) => s.id).join(', ')}`), false
  const songs = wanted ? all.filter((s) => wanted.includes(s.id)) : all
  if (!songs.length) return print(`${name} has no songs yet: sound add ${name} <file or folder>`), false
  const info = await json<Info>(INFO)
  if (!info || !existsSync(info.code) || !trainable(info.code).includes(size)) return print(`training needs the ${size} base model: sound get ${size} --training`), false

  // the word every caption begins with; making a sound puts it before your prompt
  const word = `${name.replace(/[^a-z0-9]/g, '')}kp`
  let n = 1
  while (m.models.some((x) => x.id === `${size}-${n}`) || existsSync(path.join(setDir(name), 'adapters', `${size}-${n}.safetensors`))) n++
  const id = `${size}-${n}`
  const adapter = `adapters/${id}.safetensors`
  // the clips and their compressed form, only for this training: cleared before it and after it
  const work = path.join(setDir(name), '.training')
  await fs.rm(work, { recursive: true, force: true })
  const job = { songs: songs.map((s) => ({ file: path.join(setDir(name), s.file), words: s.words || s.name })), word: `${word}, ${name}`, steps, work, out: path.join(setDir(name), adapter) }
  const [cmd, ...py] = python(info.code)
  try {
    return await runRecipe({
      recipe: 'sound train',
      params: { set: name, size, songs: songs.map((s) => s.id), steps },
      outputs: [`workspace/sounds/${name}/${adapter}`],
      steps: [
        { kind: 'spawn', argv: [cmd, ...py, SCRIPT, 'train', '--code', info.code, '--size', size, '--jobs', JSON.stringify(job)], env: ENV },
        {
          kind: 'do',
          display: `write workspace/sounds/${name}/manifest.json`,
          run: async () => {
            const result = await json<{ clips: number; steps: number; minutes: number }>(path.join(work, 'result.json'))
            if (!result) throw new Error('the training left no result')
            const now = (await readSet(name)) ?? m
            now.models.push({ id, name: `${size} ${n}, ${songs.length === 1 ? songs[0].name : `${songs.length} songs`}`, size, trainedOn: songs.map((s) => s.name).join(', '), about: '', ...result, word, adapter })
            await writeSet(name, now)
          },
        },
      ],
    })
  } finally {
    await fs.rm(work, { recursive: true, force: true })
  }
}

/** The longest sound each size was made for, in seconds. */
const LONGEST: Record<Size, number> = { small: 120, medium: 380 }
/** The number options: from, to, and Stability's name for the ones passed straight on. */
const NUMBERS: Record<string, { min: number; max: number; as?: string; whole?: boolean }> = {
  strength: { min: 0, max: 2 },
  'mix-strength': { min: 0, max: 2 },
  steps: { min: 1, max: 100, as: 'steps', whole: true },
  guidance: { min: -5, max: 15, as: 'cfg' },
  projection: { min: 0, max: 1, as: 'apg' },
  noise: { min: 0.05, max: 2, as: 'init-noise-level' },
  'from-at': { min: 0, max: 3600 },
  seed: { min: 0, max: 2 ** 31 - 1, whole: true },
  seconds: { min: 5, max: 380 },
}
const WORDS = ['with', 'mix', 'without', 'adapter-steps', 'from', 'part']

const USAGE = [
  'usage: sound make <set> "<prompt>" [--with <adapter|small|medium>] [--strength 0.5] [--seconds 30] [--seed n] [--compare]',
  '  the adapter:   --adapter-steps 1-4 (only in those steps) · --mix <adapter> --mix-strength 0.5 (a second one)',
  '  the making:    --steps 8 · --guidance 1 · --projection 1 · --without "<words>" · --noise 1',
  '  from a sound:  --from <file in the workspace> [--from-at 0] --noise 0.5 · --part 5,10 (remake only those seconds)',
].join('\n')

async function make(args: string[]): Promise<boolean> {
  const pos: string[] = []
  const o: Record<string, string> = {}
  let compare = false
  const no = (why: string) => (print(why), false)
  for (let i = 0; i < args.length; i++) {
    const key = args[i].slice(2)
    if (args[i] === '--compare') compare = true
    else if (args[i].startsWith('--') && (key in NUMBERS || WORDS.includes(key))) o[key] = args[++i] ?? ''
    else if (args[i].startsWith('--')) return no(`sound make: no ${args[i]}\n${USAGE}`)
    else pos.push(args[i])
  }
  const [name, prompt] = pos
  if (pos.length !== 2 || !NAME.test(name) || !prompt.trim() || prompt.length > 500) return no(USAGE)
  for (const [k, { min, max, whole }] of Object.entries(NUMBERS)) {
    if (o[k] === undefined) continue
    const n = Number(o[k])
    if (!o[k].trim() || !(n >= min && n <= max) || (whole && !Number.isInteger(n))) return no(`--${k} is a ${whole ? 'whole ' : ''}number from ${min} to ${max}`)
  }
  const dir = path.join(WORKSPACE, 'sounds', name)
  const set = await json<SoundSet>(path.join(dir, 'manifest.json'))
  if (!set?.models) return no(`no workspace/sounds/${name}; put sounds-${name}.zip in workspace/shared, then: unzip sounds-${name}.zip`)
  const model = o.with ? set.models.find((m) => m.id === o.with) : (set.own ? set.models.findLast((m) => m.adapter) : undefined) ?? set.models.find((m) => m.adapter) // your own set: the newest adapter
  if (!model || !(model.adapter || !model.word)) return no(`--with: one of ${set.models.filter((m) => m.adapter || !m.word).map((m) => m.id).join(', ')}`)
  const mix = o.mix ? set.models.find((m) => m.id === o.mix && m.adapter) : undefined
  if (o.mix && (!mix || !model.adapter || mix === model || mix.size !== model.size)) return no('--mix is a second adapter, for the same size of model as the first')
  const strength = Number(o.strength ?? 0.5)
  const seconds = Number(o.seconds ?? 30)
  if (seconds > LONGEST[model.size]) return no(`the ${model.size} model makes up to ${LONGEST[model.size]} seconds`)
  const seed = o.seed === undefined ? randomInt(1, 100000) : Number(o.seed)
  if (o.without && o.without.length > 500) return no('--without is up to 500 characters')
  if (o['adapter-steps'] && !/^\d{1,3}(-\d{0,3})?$/.test(o['adapter-steps'])) return no('--adapter-steps is a range of steps, like 1-4 or 3-')
  let source: string | undefined
  if (o.from) {
    source = path.resolve(WORKSPACE, o.from)
    if (!source.startsWith(WORKSPACE + path.sep) || !/\.(wav|flac|mp3)$/i.test(source) || !existsSync(source)) return no(`--from: no wav, flac or mp3 at workspace/${o.from}`)
  }
  const part = o.part?.split(',').map(Number)
  if (part && (!source || part.length !== 2 || !(part[0] >= 0 && part[0] < part[1] && part[1] <= seconds))) return no('--part is two times in seconds, like 5,10, within the length, and needs --from')
  const info = await json<Info>(INFO)
  if (!info || !existsSync(info.code) || !present(info.code).includes(model.size)) return print(`Stable Audio 3 ${model.size} isn't here yet: sound get ${model.size}`), false

  const take = new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')
  const outDir = path.join(WORKSPACE, 'sounds', `${name}-made`)
  await fs.mkdir(outDir, { recursive: true })
  const sounds: Made[] = []
  const add = (adapted: boolean) =>
    sounds.push({ file: `${take}-${adapted ? model.id : `${model.size}-no-adapter`}.wav`, prompt, model: adapted ? model.id : model.size, modelName: adapted ? [model.name, ...(mix ? [mix.name] : [])].join(' + ') : `${model.size}, no adapter`, size: model.size, adapter: adapted, ...(adapted && { strength }), seed, seconds, params: { ...o, seed: String(seed) }, take, created: new Date().toISOString() })
  if (model.adapter) add(true)
  if (!model.adapter || compare) add(false)
  const file = (m: Model, by: number) => [path.join(dir, m.adapter!), `strength=${by}`, ...(o['adapter-steps'] ? [`steps=${o['adapter-steps']}`] : [])]
  const options = Object.fromEntries(Object.entries(NUMBERS).flatMap(([k, { as }]) => (as && o[k] !== undefined ? [[as, o[k]]] : [])))
  if (o.without) options['negative-prompt'] = o.without
  if (part) options['inpaint-range'] = part.join(',')
  const jobs = sounds.map((s) => ({
    size: s.size,
    // an adapter's word is what its captions began with
    prompt: s.adapter ? [model.word, mix?.word, name, prompt].filter(Boolean).join(', ') : prompt,
    seed,
    seconds,
    out: path.join(outDir, s.file),
    options,
    ...(source && { source, source_at: Number(o['from-at'] ?? 0) }),
    ...(s.adapter && { adapters: [file(model, strength), ...(mix ? [file(mix, Number(o['mix-strength'] ?? 0.5))] : [])] }),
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
  if (sub === 'get' && (rest.length === 1 || (rest.length === 2 && rest[1] === '--training'))) return get(rest[0], rest.length === 2)
  if (sub === 'add') return add(rest[0], rest.slice(1))
  if (sub === 'describe') return describe(rest)
  if (sub === 'remove') return remove(rest)
  if (sub === 'train') return train(rest)
  if (sub === 'folder' && rest.length === 1) return folder(rest[0])
  if (sub === 'make') return make(rest)
  print('usage: sound add <set> <file or folder> … | sound describe <set> <song> "<words>" | sound remove <set> <song> | sound train <set> … | sound get <small|medium> [--training] | sound folder <path> | sound make <set> "<prompt>" …')
  return false
}
