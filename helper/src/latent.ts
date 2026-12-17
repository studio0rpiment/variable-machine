import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { WORKSPACE } from './config.ts'
import { broadcast, print } from './hub.ts'
import { runRecipe } from './pipeline.ts'
import { encoderPresent } from './tools.ts'
import { IMAGE_EXT, encoderModel } from './shared/kinds.ts'
import { PY_ENV, UV_LATENT } from './shared/recipes.ts'
import { joinWords } from './shared/quote.ts'
import { trashCommand } from './trash.ts'

/**
 * `latent …`: the latent image of a collection, the picture a set of images
 * holds without any one of them showing it. The work is
 * python/variable_machine/latent.py, run in the python project's `latent`
 * extra (torch, diffusers): Kandinsky 2.2's encoder puts each picture into
 * 1280 numbers, the collection's mean and main axes are fitted to them, and
 * Kandinsky's decoder turns the mean back into a picture.
 *
 *   latent example <set>                         a made-up person's photo roll, as three screenshots, to try the card: images/<set>/
 *   latent crop images/<screenshots> <set>          screenshots cut down to the pictures in them: images/<set>/; each
 *                                                  screenshot is looked at on its own, a grid or one picture (--grid or --single to say)
 *   latent make <name> images/<set> [--with taesd]   the latent image, its axes, the pixel average and the check: latents/<name>/
 *   latent train <name> [--steps 800]            the decoder learns the collection (LoRA), and draws the latent image again
 *   latent gallery <name> images/<set> [--brings 4]   every picture measured against it: outputs/<set>-<name>/
 *   latent ways <name>                           the composite and the average in the decoder's codes (make runs it too)
 *   latent themes <name> [--themes 5]            what recurs in the set: groups, each with a composite, its centre drawn and words
 *   latent walk <name> --to theme-1|picture-12|words|"a sentence" [--frames 24]   an animation out from the latent image
 *   latent room <name> [<text> …]                the installation's page made ready, with passages of the texts: latents/<name>/room/
 *   latent respond <name> --pick 3,7,12          a visitor's choice of pictures, drawn: latents/<name>/room/responses/
 *
 * With --with taesd, make uses TAESD (10 MB, MIT) instead, for an 8 GB Mac:
 * its latent image is a soft blur, not a picture. The latent folder keeps
 * which model made it, and every later command uses the same one; train and
 * walks to words are Kandinsky's only.
 *
 * A mean and a few directions of spread is all it is. "Subconscious" is the
 * project's frame; the card's texts give that frame its history.
 */

const NAME = /^[a-z0-9][a-z0-9._-]{0,63}$/
const SET = /^(?:workspace\/)?images\/([a-z0-9][a-z0-9._-]{0,63})\/?$/
const ws = (...p: string[]) => path.join(WORKSPACE, ...p)
const exists = (p: string) => fs.access(p).then(() => true, () => false)
const readJson = async <T>(p: string): Promise<T | null> => {
  try {
    return JSON.parse(await fs.readFile(p, 'utf8')) as T
  } catch {
    return null
  }
}
const SCRIPT = 'python/variable_machine/latent.py'
const shown = (argv: string[]) => joinWords([...Object.entries(PY_ENV).map(([k, v]) => `${k}=${v}`), ...argv])

export interface LatentCheck {
  pictures: number
  centreAcrossHalves: number
  axis1AcrossHalves: number
  asideFitRatio: number
  centreStable: boolean
  axesStable: boolean
  asideFits: boolean
  axisShares: number[]
}

function flags(words: string[]) {
  const pos: string[] = []
  const opts: Record<string, string> = {}
  for (let i = 0; i < words.length; i++) {
    if (words[i].startsWith('--')) opts[words[i].slice(2)] = words[++i] ?? ''
    else pos.push(words[i])
  }
  return { pos, opts }
}

/** The model a latent image is made with: Kandinsky 2.2 (16 GB), or TAESD (any Mac). */
export type LatentModel = 'kandinsky' | 'taesd'

/** Which model made workspace/latents/<name>: its manifest says; one made before TAESD was built is Kandinsky's. */
async function modelOf(name: string): Promise<LatentModel> {
  const m = await readJson<{ model?: LatentModel }>(ws('latents', name, 'manifest.json'))
  return m?.model === 'taesd' ? 'taesd' : 'kandinsky'
}

async function ready(model: LatentModel = 'kandinsky'): Promise<boolean> {
  if (model === 'taesd') {
    const t = encoderModel('taesd')!
    if (!(await encoderPresent(t))) return print(`latent needs TAESD first: model get taesd (${t.license}, about ${t.mb} MB)`), false
    return true
  }
  const k = encoderModel('kandinsky')!
  if (!(await encoderPresent(k))) {
    print(`latent needs Kandinsky 2.2 first: model get kandinsky (${k.license}, about ${(k.mb / 1000).toFixed(1)} GB)`)
    return false
  }
  const gb = os.totalmem() / 2 ** 30
  if (gb < 15) {
    print(`latent: this Mac has ${gb.toFixed(0)} GB of memory; Kandinsky needs 16 GB or more (it peaks at about 8 GB, 9 GB to train). On this Mac, make it with TAESD: model get taesd, then latent make <name> images/<set> --with taesd`)
    return false
  }
  return true
}

async function images(set: string): Promise<string[]> {
  return (await fs.readdir(ws('images', set)).catch(() => [] as string[])).filter((f) => IMAGE_EXT.test(f) && !f.startsWith('.'))
}

/** Screenshots hold other people's posts: a set made from them is kept out of zips (share.ts), and so is all made from it. */
export const PRIVATE = "screenshots of other people's posts: student project only, kept on this computer"

/** What the example is: drawn from written prompts, nobody's, so it is shared like any public-domain set. */
export const EXAMPLE_LICENSE = 'made up: drawn by Kandinsky 2.2 (Apache 2.0) from the written prompts in example.json; nobody\'s pictures, free to share'

/** `latent example <set>`: a made-up person's photo roll, drawn from 45 prompts by Kandinsky's prior and decoder, as three photo roll screenshots in images/<set>/. */
async function example(args: string[], line: string): Promise<boolean> {
  const { pos, opts } = flags(args)
  const [name] = pos
  if (!name || !NAME.test(name) || pos.length !== 1 || Object.keys(opts).length) {
    print("usage: latent example <set>   (a made-up person's photo roll, as three screenshots, into workspace/images/<set>/; then latent crop images/<set> <set>-pictures)")
    return false
  }
  if (await exists(ws('images', name))) return print(`latent example: workspace/images/${name} exists; choose another name`), false
  const prior = encoderModel('kandinsky-prior')!
  if (!(await encoderPresent(prior))) return print(`latent example draws from words with Kandinsky's prior: model get kandinsky-prior (${prior.license}, about ${(prior.mb / 1000).toFixed(1)} GB)`), false
  if (!(await ready())) return false
  print('  45 pictures: about a minute for the prior, then about 28 s a picture (25 minutes on 32 GB)')
  const out = `workspace/images/${name}`
  const argv = [...UV_LATENT, 'python', SCRIPT, 'example', out]
  return runRecipe({
    recipe: 'latent-example',
    params: { name },
    outputs: [`${out}/example.json`],
    steps: [
      { kind: 'spawn', argv, env: PY_ENV },
      {
        kind: 'do',
        display: `write ${out}/manifest.json`,
        run: async () => {
          const manifest = {
            name,
            kind: 'images',
            created: new Date().toISOString(),
            license: EXAMPLE_LICENSE,
            example: true,
            about: "three screenshots of a made-up person's photo roll, 45 pictures drawn from prompts",
            inputs: ['workspace/tools/kandinsky-prior', 'workspace/tools/kandinsky'],
            command: [line, shown(argv)],
          }
          await fs.writeFile(ws('images', name, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
          broadcast({ type: 'workspace.changed', path: `images/${name}/manifest.json`, kind: 'add' })
          print(`  next: latent crop images/${name} ${name}-pictures`)
        },
      },
    ],
  })
}

/**
 * `latent crop images/<screenshots> <set> [--grid | --single]`: the screenshots cut down to their pictures, into
 * images/<set>/. Each screenshot is looked at on its own: a grid (a photo roll, Instagram's Saved grid) gives its
 * thumbnails, anything else its one picture, so the student doesn't have to say which kind they took; --grid or
 * --single says it for all of them. Cutting the same screenshots again moves the last cut to the Trash first, so
 * the set keeps its name and the steps after it still fit.
 */
async function cropShots(args: string[], line: string): Promise<boolean> {
  const how = args.includes('--grid') ? 'grid' : args.includes('--single') ? 'single' : 'auto'
  const { pos, opts } = flags(args.filter((a) => a !== '--grid' && a !== '--single'))
  const [folder, name] = pos
  const from = SET.exec(folder ?? '')?.[1]
  if (!from || !name || !NAME.test(name) || pos.length !== 2 || Object.keys(opts).length) {
    print('usage: latent example <set> | latent crop images/<screenshots> <set> [--grid | --single]   (screenshots cut down to their pictures, into workspace/images/<set>/: a grid, the Saved grid or a photo roll, gives one picture a thumbnail; a post, story or reel its one picture. Each screenshot is looked at on its own; --grid or --single says it for all)')
    return false
  }
  const n = (await images(from)).length
  if (!n) return print(`latent crop: no pictures in workspace/images/${from}`), false
  if (await exists(ws('images', name))) {
    // cut from these screenshots before: cut again, the last cut to the Trash; any other set keeps its name
    const before = await readJson<{ crop?: { from?: string } }>(ws('images', name, 'manifest.json'))
    if (before?.crop?.from !== from) return print(`latent crop: workspace/images/${name} exists, and wasn't cut from images/${from}; choose another name`), false
    print(`  images/${name} was cut from these screenshots before: it goes to the Trash, and they are cut again`)
    if (!(await trashCommand([`images/${name}`]))) return false
    broadcast({ type: 'workspace.changed', path: `images/${name}`, kind: 'unlinkDir' })
    if (await exists(ws('latents', name))) print(`  latents/${name} was made from the last cut: trash latents/${name}, then make it again`)
  }
  const out = `workspace/images/${name}`
  const argv = [...UV_LATENT, 'python', SCRIPT, 'crop', `workspace/images/${from}`, out, ...(how !== 'auto' ? [`--${how}`] : [])]
  return runRecipe({
    recipe: 'latent-crop',
    params: { from, name, how },
    outputs: [`${out}/crops.json`],
    steps: [
      { kind: 'spawn', argv, env: PY_ENV },
      {
        kind: 'do',
        display: `write ${out}/manifest.json; screenshots are marked private, the example stays shared`,
        run: async () => {
          const crops = await readJson<{ crops: { file: string }[]; grids?: number }>(ws('images', name, 'crops.json'))
          const grids = crops?.grids ?? 0
          const src = ws('images', from, 'manifest.json')
          const srcM = await readJson<Record<string, unknown> & { example?: boolean }>(src)
          // the example is nobody's: its pictures are shared like any public set; anyone's screenshots stay private
          const made = srcM?.example
          const manifest = {
            name,
            kind: 'images',
            created: new Date().toISOString(),
            ...(made ? { license: EXAMPLE_LICENSE, example: true } : { license: PRIVATE, private: true }),
            about: `${crops?.crops.length ?? 0} pictures cut from ${n} screenshots in images/${from}${grids ? ` (${grids === n ? 'grids' : `${grids} of them grids`})` : ''}`,
            inputs: [`workspace/images/${from}`],
            command: [line, shown(argv)],
            crop: { from, grid: grids > 0, grids, how },
          }
          await fs.writeFile(ws('images', name, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
          if (!made) {
            const m = srcM ?? { name: from, kind: 'images', created: manifest.created, inputs: [], command: 'uploaded' }
            await fs.writeFile(src, JSON.stringify({ ...m, license: PRIVATE, private: true }, null, 2) + '\n')
          }
          broadcast({ type: 'workspace.changed', path: `images/${name}/manifest.json`, kind: 'add' })
          print(`  look through ${out} before going on: a picture with large plain areas can be cut short, and a story's text over the picture stays in it`)
          print(`  next: latent make ${name} images/${name}`)
        },
      },
    ],
  })
}

/** `latent make <name> images/<set> [--with taesd]`: the collection's latent image, axes, pixel average and check, into workspace/latents/<name>/. */
async function make(args: string[], line: string): Promise<boolean> {
  const { pos, opts } = flags(args)
  const [name, folder] = pos
  const set = SET.exec(folder ?? '')?.[1]
  const model = (opts.with ?? 'kandinsky') as LatentModel
  if (!name || !NAME.test(name) || !set || pos.length !== 2 || Object.keys(opts).some((o) => o !== 'with') || !['kandinsky', 'taesd'].includes(model)) {
    print('usage: latent make <name> images/<set> [--with taesd]   (the latent image of the pictures in workspace/images/<set>, into workspace/latents/<name>/; --with taesd for a Mac with less than 16 GB)')
    return false
  }
  const n = (await images(set)).length
  if (n < 12) return print(`latent make: workspace/images/${set} has ${n} pictures; a latent image needs 12 at the least (15 screenshots will do), and 30 before it draws its axes`), false
  if (await exists(ws('latents', name))) return print(`latent make: workspace/latents/${name} exists; choose another name, or trash latents/${name}`), false
  if (!(await ready(model))) return false
  const out = `workspace/latents/${name}`
  const argv = [...UV_LATENT, 'python', SCRIPT, 'make', `workspace/images/${set}`, out, ...(model === 'taesd' ? ['--with', 'taesd'] : [])]
  const k = encoderModel(model)!
  return runRecipe({
    recipe: 'latent-make',
    params: { name, set },
    outputs: [`${out}/latent.png`, `${out}/check.json`],
    steps: [
      { kind: 'spawn', argv, env: PY_ENV },
      {
        kind: 'do',
        display: `write ${out}/manifest.json`,
        run: async () => {
          const setM = await readJson<{ license?: string; private?: boolean }>(ws('images', set, 'manifest.json'))
          const check = await readJson<LatentCheck>(ws('latents', name, 'check.json'))
          const manifest = {
            name,
            kind: 'latent',
            created: new Date().toISOString(),
            license: `pictures: ${setM?.license ?? 'as the pictures it came from'} · model ${k.repos ? Object.values(k.repos).join(' and ') : k.repo} (${k.license})`,
            inputs: [`workspace/images/${set}`, `workspace/tools/${model}`],
            command: [line, shown(argv)],
            set,
            model,
            pictures: n,
            check,
            ways: true,
            ...(setM?.private ? { private: true } : {}),
          }
          await fs.writeFile(ws('latents', name, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
          broadcast({ type: 'workspace.changed', path: `latents/${name}/manifest.json`, kind: 'add' })
          if (n < 30) print(`  ${n} pictures: the centre and what each picture brings, but no axes; they need 30 pictures or more`)
          else if (check && !check.axesStable) print(`  axis 1 changes with the half of the collection (${check.axis1AcrossHalves.toFixed(2)}; stable at 0.7): read the axes as a sketch until there are about 100 pictures`)
          if (model === 'taesd') print(`  next: latent gallery ${name} images/${set}`)
          else print(`  next: latent gallery ${name} images/${set}, or latent train ${name} (about ${Math.max(1, Math.round((Math.min(800, n * 20) * 1.5) / 60))} min) so the decoder learns the collection's look`)
        },
      },
    ],
  })
}

/** `latent train <name> [--steps 800]`: the decoder learns the collection (LoRA), then draws the latent image and its axes again. */
async function train(args: string[], line: string): Promise<boolean> {
  const { pos, opts } = flags(args)
  const [name] = pos
  if (!name || !NAME.test(name) || pos.length !== 1 || Object.keys(opts).some((o) => o !== 'steps')) {
    print('usage: latent train <name> [--steps 800]   (50 to 5000; about 1.5 s a step; 20 a picture, up to 800, when not given)')
    return false
  }
  const m = await readJson<{ set: string; command: string[]; pictures?: number }>(ws('latents', name, 'manifest.json'))
  if (!m) return print(`latent train: no workspace/latents/${name}; make it first with latent make ${name} images/<set>`), false
  // a few pictures and many steps: the decoder learns the pictures themselves, not their look. 20 steps a picture (40 views of each) is the most.
  const steps = opts.steps === undefined ? Math.min(800, Math.max(50, (m.pictures ?? 40) * 20)) : Number(opts.steps)
  if (!Number.isInteger(steps) || steps < 50 || steps > 5000) return print('latent train: --steps is 50 to 5000'), false
  if (await exists(ws('latents', name, 'lora.safetensors'))) return print(`latent train: ${name} is trained already; make the latent image again under a new name to train it again`), false
  if ((await modelOf(name)) === 'taesd') return print(`latent train: ${name} was made with TAESD, which has no decoder to train here; training is Kandinsky's (16 GB or more)`), false
  if (!(await ready())) return false
  print(`  about ${Math.round((steps * 1.5) / 60)} minutes for ${steps} steps, and 9 GB of memory`)
  const out = `workspace/latents/${name}`
  const argv = [...UV_LATENT, 'python', SCRIPT, 'train', out, `workspace/images/${m.set}`, '--steps', String(steps)]
  return runRecipe({
    recipe: 'latent-train',
    params: { name, steps },
    outputs: [`${out}/lora.safetensors`, `${out}/latent-trained.png`],
    steps: [
      { kind: 'spawn', argv, env: PY_ENV },
      {
        kind: 'do',
        display: `add the training to ${out}/manifest.json`,
        run: async () => {
          const manifest = (await readJson<Record<string, unknown> & { command: string[] }>(ws('latents', name, 'manifest.json')))!
          manifest.command = [...manifest.command, line, shown(argv)]
          manifest.trained = await readJson(ws('latents', name, 'trained.json'))
          await fs.writeFile(ws('latents', name, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
          broadcast({ type: 'workspace.changed', path: `latents/${name}/manifest.json`, kind: 'change' })
        },
      },
    ],
  })
}

/** `latent gallery <name> images/<set> [--brings 4]`: a contact sheet of the set measured against the latent image, with JSON. */
async function gallery(args: string[], line: string): Promise<boolean> {
  const { pos, opts } = flags(args)
  const [name, folder] = pos
  const set = SET.exec(folder ?? '')?.[1]
  const brings = opts.brings === undefined ? 4 : Number(opts.brings)
  if (!name || !NAME.test(name) || !set || pos.length !== 2 || Object.keys(opts).some((o) => o !== 'brings') || !Number.isInteger(brings) || brings < 0 || brings > 24) {
    print('usage: latent gallery <name> images/<set> [--brings 4]   (into workspace/outputs/<set>-<name>/; --brings: how many pictures get a picture of what they bring, 0 to 24)')
    return false
  }
  if (!(await exists(ws('latents', name, 'stats.npz')))) return print(`latent gallery: no latent image workspace/latents/${name}; make one with latent make ${name} images/<set>`), false
  if (!(await images(set)).length) return print(`latent gallery: no pictures in workspace/images/${set}`), false
  if (!(await ready(await modelOf(name)))) return false
  const outName = `${set}-${name}`
  const out = `workspace/outputs/${outName}`
  const argv = [...UV_LATENT, 'python', SCRIPT, 'gallery', `workspace/latents/${name}`, `workspace/images/${set}`, out, '--brings', String(brings)]
  return runRecipe({
    recipe: 'latent-gallery',
    params: { name, set },
    outputs: [`${out}/gallery.html`, `${out}/latent.json`],
    steps: [
      { kind: 'spawn', argv, env: PY_ENV },
      {
        kind: 'do',
        display: `write ${out}/manifest.json`,
        run: async () => {
          const setM = await readJson<{ license?: string; private?: boolean }>(ws('images', set, 'manifest.json'))
          const latM = await readJson<{ private?: boolean }>(ws('latents', name, 'manifest.json'))
          const now = new Date().toISOString()
          const manifest = {
            name: outName,
            kind: 'outputs',
            created: now,
            license: setM?.license ?? 'as the pictures it came from',
            inputs: [`workspace/images/${set}`, `workspace/latents/${name}`],
            command: line,
            items: ['gallery.html', 'latent.json'].map((file) => ({ file, from: `images/${set}`, tool: 'latent', command: line, created: now })),
            ...(setM?.private || latM?.private ? { private: true } : {}),
          }
          await fs.writeFile(ws('outputs', outName, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
          broadcast({ type: 'workspace.changed', path: `outputs/${outName}/manifest.json`, kind: 'add' })
          print(`  open it: http://localhost:${process.env.VARIABLE_MACHINE_PORT ?? 4817}/api/workspace/file?path=${encodeURIComponent(`outputs/${outName}/gallery.html`)}`)
        },
      },
    ],
  })
}

/** Add what a command made to workspace/latents/<name>/manifest.json, with the command, so the card can tick its step. */
async function note(name: string, line: string, argv: string[], add: (m: Record<string, unknown>) => void) {
  const manifest = (await readJson<Record<string, unknown> & { command: string[] }>(ws('latents', name, 'manifest.json')))!
  manifest.command = [...manifest.command, line, shown(argv)]
  add(manifest)
  await fs.writeFile(ws('latents', name, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  broadcast({ type: 'workspace.changed', path: `latents/${name}/manifest.json`, kind: 'change' })
}

/** The latent image's manifest, with the set it was made from; prints why not when it isn't there. */
async function latentOf(name: string | undefined, cmd: string): Promise<{ set: string } | null> {
  const m = name && NAME.test(name) ? await readJson<{ set: string }>(ws('latents', name, 'manifest.json')) : null
  if (!m || !(await exists(ws('latents', name!, 'stats.npz')))) print(`latent ${cmd}: no latent image workspace/latents/${name ?? '<name>'}; make it first with latent make ${name ?? '<name>'} images/<set>`)
  return m
}

/** `latent ways <name>`: the composite (the pixel average of the 10 pictures nearest the centre) and the average in the decoder's own codes, decoded. `latent make` runs it too; this is for a latent image made before. */
async function moreWays(args: string[], line: string): Promise<boolean> {
  const { pos, opts } = flags(args)
  if (pos.length !== 1 || Object.keys(opts).length) return print('usage: latent ways <name>   (the composite and the average in the decoder\'s codes, beside the drawing and the pixel average)'), false
  const name = pos[0]
  const m = await latentOf(name, 'ways')
  if (!m || !(await ready(await modelOf(name)))) return false
  const argv = [...UV_LATENT, 'python', SCRIPT, 'ways', `workspace/latents/${name}`, `workspace/images/${m.set}`]
  return runRecipe({
    recipe: 'latent-ways',
    params: { name },
    outputs: [`workspace/latents/${name}/composite.png`, `workspace/latents/${name}/codes-average.png`],
    steps: [
      { kind: 'spawn', argv, env: PY_ENV },
      { kind: 'do', display: `add them to workspace/latents/${name}/manifest.json`, run: () => note(name, line, argv, (x) => (x.ways = true)) },
    ],
  })
}

/** `latent themes <name> [--themes N]`: what recurs in the set, as groups of its pictures, each with a composite, its centre drawn, and words (with Kandinsky's prior). */
async function themes(args: string[], line: string): Promise<boolean> {
  const { pos, opts } = flags(args)
  const n = opts.themes === undefined ? 0 : Number(opts.themes)
  if (pos.length !== 1 || Object.keys(opts).some((o) => o !== 'themes') || !Number.isInteger(n) || (opts.themes !== undefined && (n < 2 || n > 12))) {
    print('usage: latent themes <name> [--themes 5]   (2 to 12 groups; without it, the number that splits the set most clearly)')
    return false
  }
  const name = pos[0]
  const m = await latentOf(name, 'themes')
  const model = await modelOf(name)
  if (!m || !(await ready(model))) return false
  // with TAESD, latent.py says why there are no words
  if (model === 'kandinsky' && !(await encoderPresent(encoderModel('kandinsky-prior')!))) print("  no words for the themes without Kandinsky's prior, which reads them: model get kandinsky-prior")
  const argv = [...UV_LATENT, 'python', SCRIPT, 'themes', `workspace/latents/${name}`, `workspace/images/${m.set}`, ...(n ? ['--themes', String(n)] : [])]
  return runRecipe({
    recipe: 'latent-themes',
    params: { name },
    outputs: [`workspace/latents/${name}/themes/themes.json`],
    steps: [
      { kind: 'spawn', argv, env: PY_ENV },
      {
        kind: 'do',
        display: `add the themes to workspace/latents/${name}/manifest.json`,
        run: async () => {
          const t = await readJson<{ themes: { n: number; size: number; words: string[]; composite: string; drawn: string }[]; words: string[] }>(ws('latents', name, 'themes', 'themes.json'))
          await note(name, line, argv, (x) => (x.themes = t ? { words: t.words, list: t.themes.map(({ n, size, words, composite, drawn }) => ({ n, size, words, composite, drawn })) } : null))
          print(`  next: latent walk ${name} --to theme-1, to see the latent image walk out to the largest theme`)
        },
      },
    ],
  })
}

/** `latent walk <name> --to theme-1|picture-12|words|"a sentence" [--frames 24]`: an animation from the latent image out to a target, drawn frame by frame. */
async function walk(args: string[], line: string): Promise<boolean> {
  const { pos, opts } = flags(args)
  const to = (opts.to ?? '').trim()
  const frames = opts.frames === undefined ? 24 : Number(opts.frames)
  if (pos.length !== 1 || !to || to.length > 200 || Object.keys(opts).some((o) => o !== 'to' && o !== 'frames') || !Number.isInteger(frames) || frames < 6 || frames > 96) {
    print('usage: latent walk <name> --to theme-1|picture-12|words|"a sentence" [--frames 24]   (6 to 96 frames, about 20 s each with the trained decoder)')
    return false
  }
  const name = pos[0]
  const m = await latentOf(name, 'walk')
  if (!m) return false
  const named = /^(theme|picture)-\d+$/.test(to)
  const model = await modelOf(name)
  if (model === 'taesd' && !named) return print(`latent walk: ${name} was made with TAESD, so it walks to a theme or a picture (--to theme-1, --to picture-12); walks to words are Kandinsky's`), false
  if ((to === 'words' || /^theme-/.test(to)) && !(await exists(ws('latents', name, 'themes', 'themes.json')))) return print(`latent walk: ${to} comes from the themes; make them first with latent themes ${name}`), false
  if (!named && !(await encoderPresent(encoderModel('kandinsky-prior')!))) return print("latent walk: walking to words needs Kandinsky's prior, which turns them into the encoder's numbers: model get kandinsky-prior"), false
  if (!(await ready(model))) return false
  const trained = await exists(ws('latents', name, 'lora.safetensors'))
  if (model === 'kandinsky') print(`  ${frames} frames, about ${Math.round((frames * (trained ? 20 : 10)) / 60)} min`)
  const slug = to.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'walk'
  const argv = [...UV_LATENT, 'python', SCRIPT, 'walk', `workspace/latents/${name}`, '--to', to, '--frames', String(frames)]
  return runRecipe({
    recipe: 'latent-walk',
    params: { name, to },
    outputs: [`workspace/latents/${name}/walks/${slug}.webp`],
    steps: [
      { kind: 'spawn', argv, env: PY_ENV },
      {
        kind: 'do',
        display: `add the walk to workspace/latents/${name}/manifest.json`,
        run: () => note(name, line, argv, (x) => (x.walks = [...new Set([...((x.walks as string[] | undefined) ?? []), slug])])),
      },
    ],
  })
}

/** `latent room <name> [<text> …]`: the room (#latent-room/<name>) made ready: the pictures' measures, and the passages of the texts (workspace/raw/<text>) nearest each media-theory line. */
async function makeRoom(args: string[], line: string): Promise<boolean> {
  const { pos, opts } = flags(args)
  let [name, ...texts] = pos
  if (!name || !NAME.test(name) || texts.some((t) => !NAME.test(t)) || texts.length > 24 || Object.keys(opts).some((o) => o !== 'embed') || (opts.embed !== undefined && !NAME.test(opts.embed.replace(':', '-')))) {
    print('usage: latent room <name> [<text> …] [--embed nomic-embed-text]   (the room for workspace/latents/<name>; each text is a folder in workspace/raw, brought in with data raw)')
    return false
  }
  const m = await readJson<{ set: string; private?: boolean }>(ws('latents', name, 'manifest.json'))
  if (!m || !(await exists(ws('latents', name, 'stats.npz')))) return print(`latent room: no latent image workspace/latents/${name}; make it first with latent make ${name} images/<set>`), false
  // a text not brought in is left out, with a line saying so, rather than stopping the room
  const here: string[] = []
  for (const t of texts) {
    if (await exists(ws('raw', t, 'chunks.jsonl'))) here.push(t)
    else print(`latent room: no text workspace/raw/${t}, so the room reads without it; bring it in with data raw, then make the room again`)
  }
  texts = here
  const out = `workspace/latents/${name}/room`
  const argv = [...UV_LATENT, 'python', SCRIPT, 'room', `workspace/latents/${name}`, `workspace/images/${m.set}`, ...texts.map((t) => `workspace/raw/${t}`), ...(opts.embed ? ['--embed', opts.embed] : [])]
  return runRecipe({
    recipe: 'latent-room',
    params: { name, texts },
    outputs: [`${out}/room.json`],
    steps: [
      { kind: 'spawn', argv, env: PY_ENV },
      {
        kind: 'do',
        display: `add the room to workspace/latents/${name}/manifest.json`,
        run: async () => {
          const manifest = (await readJson<Record<string, unknown> & { command: string[] }>(ws('latents', name, 'manifest.json')))!
          manifest.command = [...manifest.command, line, shown(argv)]
          manifest.room = { texts, created: new Date().toISOString() }
          await fs.writeFile(ws('latents', name, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
          broadcast({ type: 'workspace.changed', path: `latents/${name}/manifest.json`, kind: 'change' })
          print(`  open the room: http://localhost:${process.env.VARIABLE_MACHINE_PORT ?? 4817}/#latent-room/${name} (full screen: the browser's full-screen key)`)
        },
      },
    ],
  })
}

/** `latent respond <name> --pick 3,7,12`: the centre of the pictures a visitor chose, drawn twice, and how near it is to the set's. The room runs it. */
async function respond(args: string[]): Promise<boolean> {
  const { pos, opts } = flags(args)
  const [name] = pos
  const picks = (opts.pick ?? '').split(',').map(Number)
  const room = await readJson<{ pictures: unknown[] }>(ws('latents', name ?? '', 'room', 'room.json'))
  if (!name || !NAME.test(name) || pos.length !== 1 || Object.keys(opts).some((o) => o !== 'pick') || !opts.pick || picks.some((n) => !Number.isInteger(n) || n < 1)) {
    print('usage: latent respond <name> --pick 3,7,12   (the pictures, by their numbers in the room, 1 to 10)')
    return false
  }
  if (!room) return print(`latent respond: no room for ${name}; make it first with latent room ${name}`), false
  const n = new Set(picks).size
  if (n < 1 || n > 10) return print('latent respond: choose 1 to 10 pictures'), false
  if (picks.some((p) => p > room.pictures.length)) return print(`latent respond: the pictures are numbered 1 to ${room.pictures.length}`), false
  const key = [...new Set(picks)].sort((a, b) => a - b).join('-')
  const made = await exists(ws('latents', name, 'room', 'responses', `${key}.json`))
  if (!made && !(await ready(await modelOf(name)))) return false
  const argv = [...UV_LATENT, 'python', SCRIPT, 'respond', `workspace/latents/${name}`, '--pick', key.split('-').join(',')]
  return runRecipe({
    recipe: 'latent-respond',
    params: { name, picks: key },
    outputs: [`workspace/latents/${name}/room/latest.json`],
    steps: [{ kind: 'spawn', argv, env: PY_ENV }],
  })
}

export async function latentCommand(args: string[], line: string): Promise<boolean> {
  const [sub, ...rest] = args
  if (sub === 'example') return example(rest, line)
  if (sub === 'crop') return cropShots(rest, line)
  if (sub === 'make') return make(rest, line)
  if (sub === 'train') return train(rest, line)
  if (sub === 'gallery') return gallery(rest, line)
  if (sub === 'ways') return moreWays(rest, line)
  if (sub === 'themes') return themes(rest, line)
  if (sub === 'walk') return walk(rest, line)
  if (sub === 'room') return makeRoom(rest, line)
  if (sub === 'respond') return respond(rest)
  print('usage: latent crop images/<screenshots> <set> [--grid | --single] | latent make <name> images/<set> [--with taesd] | latent train <name> [--steps 800] | latent gallery <name> images/<set> [--brings 4] | latent ways <name> | latent themes <name> [--themes 5] | latent walk <name> --to theme-1 | latent room <name> [<text> …] | latent respond <name> --pick 3,7,12')
  return false
}
