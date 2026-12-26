import { useCallback, useEffect, useState } from 'react'
import { joinWords } from '@shared/quote'
import type { DatasetManifest } from '@shared/manifest'
import { useHelperEvent, useHelperState } from '../hooks/useHelper'
import { runCommand } from '../lib/helper'
import { listDir, readFile, readManifests } from '../lib/workspace'
import CommandPreview from './CommandPreview'
import { rich, say } from '../text/say'
import { guideHref, SCHEMATICS, startGuide, useGuide } from '../lib/guide'
import { trackerOf, type Tracker } from '@shared/gesture'
import { useGestureChoices, type GestureChoices } from '../lib/gestureChoices'
import { useVoiceChoices, type Approach, type VoiceChoices } from '../lib/voiceChoices'
import { useMawazoChoices, type MawazoChoices, type MawazoWay } from '../lib/mawazoChoices'
import { SOURCE_FLAG, useResearchChoices, type ResearchChoices } from '../lib/researchChoices'
import { EXAMPLE_SET, MEDIA_TEXTS, useLatentChoices, walkSlug, walkTarget, type LatentChoices } from '../lib/latentChoices'
import { listModels } from '../lib/ollama'
import { useSoundChoices, type SoundChoices } from '../lib/soundChoices'
import type { MadeSounds, SoundFacts, SoundSet } from './SoundMode'
import { drawFlags as drawFlagsOf, QUALITIES, styleName, useDreamChoices, type DreamChoices, type LibraryText, type Quality } from '../lib/dreamChoices'

/** The tabs a step can open, by id, and what the top bar calls them. */
export const TAB_NAME = { models: 'models', merge: 'merge', data: 'data', train: 'train', prefer: 'prefer', adapters: 'adapters', chat: 'chat', share: 'share', modelfile: 'modelfile', gesture: 'gesture', segmentation: 'image segmentation' } as const
type Tab = keyof typeof TAB_NAME

/** What a step fills in on its tab when a student arrives from the card: the names the card has chosen. */
export interface Fill {
  /** the Data tab: the set to open, or "new" with the name to make */
  data?: { pick: string; newName?: string }
  /** the Train tab: the set, the adapter's name, the base, the max sequence length */
  train?: { data: string; name: string; base: string; maxSeq?: number }
  /** the Modelfile tab: the model a new variant starts from */
  modelfile?: { base: string }
  /** the Prefer tab: the preference set, and the model it starts from */
  prefer?: { data: string; model: string }
  /** the Chat tab: the models to put in its columns, in order; null leaves a column as it is */
  chat?: { models: (string | null)[] }
  /** the image segmentation tab: the set to open (a new one by that name, if it isn't there yet), and whose pictures they are */
  look?: { set: string; license?: string; make?: boolean; lock?: boolean }
}

/** One note of a step's walkthrough: the control it points at (its flag's id, or a data-guide marker) and what it says. */
export interface Note {
  at: string
  text: string
}

export interface Step {
  name: string
  tab: Tab
  /** the commands it runs, in order, filled from the workspace where it can be; none when it is done in the page */
  commands: string[]
  done: boolean
  /** not built yet */
  /** about how long its command takes, in seconds, for the wait shown while it runs */
  about?: number
  soon?: boolean
  /** the start of a second way: its steps take the place of the ones above */
  or?: boolean
  /** what it found, once it has run */
  result?: string
  /** a file it made, to open: a workspace path, or a page of the app (#…) */
  link?: { path: string; label: string }
  fill?: Fill
  /** the walkthrough on its tab, a note at a time; a step without notes shows its commands in the guide bar */
  notes?: Note[]
  /** the box it sits on in the Start map (FlowMap's node id), for a project's schematic */
  node?: string
  /** project mode: the parts of its tab it uses (lib/parts.tsx); the tab's other marked parts hide. Unset: the whole tab */
  parts?: string[]
  /** pictures it made, shown on the step: workspace paths */
  show?: { path: string; label: string }[]
  /** project mode: a view of its own under the step, in place of a tab (the dream reading's deck, guide texts, combinations, room) */
  view?: 'dream-cards' | 'dream-deck' | 'dream-texts' | 'dream-combination' | 'dream-room' | 'dream-drawings' | 'mawazo-widget' | 'mawazo-handin' | 'sound-originals' | 'sound-songs' | 'sound-words' | 'sound-train' | 'sound-training' | 'sound-compare' | 'sound-prompt'
}

/** What the gesture controller's schematic shows beside its steps: the set, and the decisions as the workspace has them. */
export interface GestureFacts {
  /** the set the steps are about; made says whether it exists yet */
  set: string
  made: boolean
  /** what it follows: the set's tracker, or the choice for a new set */
  tracker: Tracker
  /** the set is a copy of an example set: its gestures came recorded */
  example: boolean
  /** the example sets, by name, for each tracker */
  exampleSets: { folder: string; tracker: Tracker }[]
  counts: Record<string, number>
  trained?: { k: number; examples: number; check: { heldOut: number; correct: number } }
  sent: boolean
}

export interface Project {
  id: string
  title: string
  does: string
  get: string
  limits?: string
  steps: Step[]
  gesture?: GestureFacts
  /** a character's voice, followed as a project: the route the decisions draw */
  voice?: VoiceFacts
  /** the research bot, followed as a project: the route the decisions draw */
  research?: ResearchFacts
  /** the latent image, followed as a project: the route the decisions draw */
  latent?: LatentFacts
  /** the dream reading, followed as a project: the route the decisions draw */
  dream?: DreamFacts
  /** Mawazo, followed as a project: the route the decisions draw */
  mawazo?: MawazoFacts
  /** the sound style, followed as a project: its steps, its set of recordings and examples, and what was made */
  sound?: SoundFacts
}

/** What Mawazo's schematic and views show: the route's steps and the names it uses. */
export interface MawazoFacts {
  way: MawazoWay
  steps: Step[]
  /** the model the widget calls: mawazo-words, mawazo or mawazo-dpo */
  model: string
  /** whether that model is in Ollama yet */
  ready: boolean
  /** the adapter whose fused model or adapter folder is handed in, once trained */
  adapter?: string
  /** the hand-in's zip, in workspace/shared, and whether it is there */
  zip?: string
  zipped: boolean
  /** what it needs from the internet, to run offline after */
  offline: OfflineItem[]
}

/** What the latent image's schematic shows: the route's steps, and what the decisions can choose from. */
export interface LatentFacts {
  steps: Step[]
  /** the picture sets there are, to measure against the latent image */
  sets: string[]
  /** the set the latent image is made from */
  collection: string
  /** your own texts brought in (data raw file), by name */
  own: string[]
  /** what it needs from the internet, to run offline after */
  offline: OfflineItem[]
}

/** One thing a project needs from the internet, whether it is here, and the command that gets it. */
export interface OfflineItem {
  name: string
  here: boolean
  line: string
}

/** What the dream reading's schematic and views show: the route's steps, and what the decisions can choose from. */
export interface DreamFacts {
  steps: Step[]
  /** the dream folder followed, as its manifest says */
  folder?: Have['dreams'][number]
  /** the image sets there are, with how many pictures each has */
  sets: { folder: string; pictures: number }[]
  /** the guide texts there are: brought in (raw/…) and uploaded (uploads/…) */
  raw: string[]
  uploads: string[]
  ollama: { name: string; size: number }[]
  tools: string[]
  /** the trained dream reader's card: the same dream, with a reader and a style trained by the student */
  trained?: boolean
  /** what it needs from the internet, to run offline after */
  offline: OfflineItem[]
}

/** What the research bot's schematic shows: the route's steps, and what the decisions can choose from. */
export interface ResearchFacts {
  steps: Step[]
  /** the research folder followed, if there is one yet */
  folder?: ResearchFolder
  folders: string[]
  /** the Ollama models there are, with their size in bytes */
  ollama: { name: string; size: number }[]
  /** the point of view made, once it is in Ollama */
  view?: string
  /** what it needs from the internet, to run offline after */
  offline: OfflineItem[]
}

/** What a character's voice schematic shows: the steps of the route chosen, and what the decisions can choose from. */
export interface VoiceFacts {
  approach: Approach
  /** the route's steps, in order, for the approach and the decisions under it */
  steps: Step[]
  /** the texts there are to draft rows from: raw/<name> or uploads/<file> */
  texts: { id: string; source?: string }[]
  /** the Ollama models there are, with their size in bytes */
  ollama: { name: string; size: number }[]
  /** voices trained by imitating, on the chosen base */
  voices: string[]
}

/** How many pairs a preference set needs before Prefer: 40 made the README's concise set work; 30 is the least we ask. */
const PAIRS = 30

interface Raw {
  folder: string
  created?: string
  name: string
  source?: string
  columns?: string[]
}
interface Adapter {
  folder: string
  created?: string
  name: string
  data: string
  base: string
  /** lora, dora, full, or dpo for a Prefer run */
  method?: string
  iters?: number
  /** train --keep best: the step kept, where the set-aside rows' loss was lowest */
  kept?: { iter: number; valLoss: number }
}
interface Gesture {
  folder: string
  created?: string
  tracker?: string
  counts: Record<string, number>
  trained?: GestureFacts['trained']
  sent?: unknown
}
interface Output {
  folder: string
  created?: string
  items?: { tool: string }[]
}

/** What the workspace has, read once and again whenever it changes: enough to say which steps are done. */
interface Have {
  raw: Raw[]
  data: (DatasetManifest & { folder: string })[]
  adapters: Adapter[]
  /** models in Ollama made here, by their Modelfile: the adapter each was exported from, if any */
  models: { model: string; created: string; adapter: string | null }[]
  /** "dataset/model" for every `ask check` that has run */
  checks: Set<string>
  packages: string[]
  tools: string[]
  images: string[]
  /** the first photo in the set the cut-out step uses */
  photo: string | null
  outputs: Output[]
  gestures: Gesture[]
  /** the example gesture sets Variable Machine comes with */
  exampleGestures: Gesture[]
  /** research folders, with the files each has (screen.json, reading-list.md), and what screen.json holds */
  research: ResearchFolder[]
  /** texts uploaded for drafting rows from (data draft --from uploads/…) */
  texts: string[]
  /** PDFs uploaded, for the research bot to read in full (papers add) */
  pdfs: string[]
  /** the Ollama models, with their size in bytes */
  ollama: { name: string; size: number }[]
  /** blends made on the Merge tab */
  merges: { folder: string; created?: string; a: string; b: string; base: string }[]
  /** days of chat log, each a file in workspace/chat */
  chatLogs: number
  /** mood classifiers, with their check on the pictures set aside */
  classifiers: { folder: string; created?: string; data: string; check?: { setAside: number; accuracy: number; macroF1: number; commonest: number; commonestLabel: string; textsAlone: number; labelsAlone: number } }[]
  /** picture datasets that have a labels.md (mood describe has run) */
  described: string[]
  /** each image set's manifest: what it is, and where it came from */
  imageSets: { folder: string; created?: string; about?: string; private?: boolean; crop?: { from: string; grid: boolean }; command?: string | string[] }[]
  /** latent images, with the set each was made from, its check and its training */
  latents: { folder: string; created?: string; set: string; check?: { pictures: number; centreAcrossHalves: number; axis1AcrossHalves: number; centreStable: boolean; axesStable: boolean }; trained?: { steps: number; minutes: number } | null; room?: { texts: string[] }; ways?: boolean; model?: 'kandinsky' | 'taesd'; themes?: { words: string[]; list: { n: number; size: number; words: string[]; composite: string; drawn: string }[] } | null; walks?: string[] }[]
  /** dream installations, with the four sets each was made from, and how many responses it has given */
  dreams: { folder: string; created?: string; sets?: Record<'who' | 'what' | 'when' | 'where', string>; combinations?: number; guide?: string[]; interpreted?: number; drawn?: number; byModel?: Record<string, number>; styled?: number }[]
  /** sets of recordings with adapters and examples, and what was made with them (sound make) */
  sounds: (SoundSet | MadeSounds)[]
  /** the sizes of Stable Audio 3 that are here */
  soundSizes: SoundFacts['sizes']
  /** the ones adapters can be trained for: their base model is here too */
  soundTraining: SoundFacts['sizes']
  /** the last choice and response of each dream installation */
  dreamState: Record<string, { chosen: boolean; response: string | null }>
  /** each image set's number of pictures */
  setSizes: Record<string, number>
  /** the zips in workspace/shared */
  zips: string[]
  /** from the helper: the Python extras installed, and the Hugging Face models downloaded */
  extras: string[]
  bases: string[]
}

/** What a project needs, one thing at a time: a tool model, an Ollama model, a training base, Python packages, a text. */
const want = {
  tool: (h: Have, t: string): OfflineItem => ({ name: t, here: h.tools.includes(t), line: joinWords(['model', 'get', t]) }),
  pull: (h: Have, m: string): OfflineItem => ({ name: m, here: h.ollama.some((x) => x.name === m || x.name === `${m}:latest`), line: joinWords(['ollama', 'pull', m]) }),
  base: (h: Have, id: string): OfflineItem => ({ name: id, here: h.bases.includes(id), line: joinWords(['model', 'get', id]) }),
  python: (h: Have, extras: string[]): OfflineItem => ({ name: say('projects.offline.python', { extras: extras.join(', ') }), here: extras.every((e) => h.extras.includes(e)), line: joinWords(['python', 'get', ...extras]) }),
  text: (h: Have, name: string, line: string): OfflineItem => ({ name, here: h.raw.some((r) => r.folder === name), line }),
}

async function readHave(): Promise<Omit<Have, 'extras' | 'bases'>> {
  const [raw, data, adapters, mfs, packages, tools, images, outputs, gestures, research, uploads, exampleGestures, classifiers, imageSets, latents, dreams, sounds] = await Promise.all([
    readManifests<Raw>('raw'),
    readManifests<DatasetManifest>('data'),
    readManifests<Adapter>('adapters'),
    listDir('modelfiles'),
    readManifests<{ name: string }>('packages'),
    // a tool model is here once its manifest is: model get writes it after the last file
    readManifests<{ name: string; sizes?: SoundFacts['sizes']; training?: SoundFacts['sizes'] }>('tools'),
    listDir('images'),
    readManifests<Output>('outputs'),
    readManifests<Gesture>('gestures'),
    readManifests<{ created?: string; runs?: unknown[]; pooled?: string[] }>('research'),
    listDir('uploads'),
    readManifests<Gesture>('examples/gestures'),
    readManifests<Have['classifiers'][number]>('classifiers'),
    readManifests<Have['imageSets'][number]>('images'),
    readManifests<Have['latents'][number]>('latents'),
    readManifests<Have['dreams'][number]>('dreams'),
    readManifests<Have['sounds'][number]>('sounds'),
  ])
  const [ollama, merges, chat, shared] = await Promise.all([
    listModels().catch(() => []),
    readManifests<Have['merges'][number]>('merges'),
    listDir('chat'),
    listDir('shared'),
  ])
  const setSizes: Have['setSizes'] = {}
  for (const i of images.filter((x) => x.dir)) setSizes[i.name] = (await listDir(`images/${i.name}`)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f.name)).length
  const dreamState: Have['dreamState'] = {}
  for (const d of dreams) {
    const files = (await listDir(`dreams/${d.folder}`)).map((f) => f.name)
    const latest = files.includes('latest.json') ? (JSON.parse((await readFile(`dreams/${d.folder}/latest.json`)) ?? 'null') as { response: string } | null) : null
    dreamState[d.folder] = { chosen: files.includes('choice.json'), response: latest?.response ?? null }
  }
  const models = await Promise.all(
    mfs
      .filter((e) => e.name.endsWith('.Modelfile'))
      .map(async (e) => {
        const text = (await readFile(`modelfiles/${e.name}`)) ?? ''
        return { model: e.name.replace(/\.Modelfile$/, ''), created: e.modified, adapter: /made by Variable Machine from adapter (\S+)/.exec(text)?.[1] ?? null }
      }),
  )
  const checks = new Set<string>()
  for (const d of data.filter((x) => x.ask))
    for (const f of await listDir(`data/${d.folder}`)) {
      const m = /^check-(.+)\.json$/.exec(f.name)
      if (m) checks.add(`${d.folder}/${m[1]}`)
    }
  const described: string[] = []
  for (const d of data.filter((x) => x.format === 'picture')) if ((await listDir(`data/${d.folder}`)).some((f) => f.name === 'labels.md')) described.push(d.folder)
  const sets = images.filter((i) => i.dir).map((i) => i.name)
  const set = sets.includes('classic-cv') || !sets.length ? 'classic-cv' : sets[0]
  const photo = (await listDir(`images/${set}`)).find((f) => /\.(jpe?g|png|webp)$/i.test(f.name))?.name ?? null
  return {
    raw,
    data,
    adapters,
    models,
    checks,
    packages: packages.map((p) => p.folder),
    zips: shared.filter((f) => f.name.endsWith('.zip')).map((f) => f.name),
    tools: tools.map((t) => t.folder),
    images: sets,
    photo: photo && `images/${set}/${photo}`,
    outputs,
    gestures,
    classifiers,
    described,
    imageSets,
    latents,
    dreams,
    sounds,
    soundSizes: tools.find((t) => t.folder === 'stable-audio')?.sizes ?? [],
    soundTraining: tools.find((t) => t.folder === 'stable-audio')?.training ?? [],
    dreamState,
    setSizes,
    exampleGestures,
    ollama: ollama.map((m) => ({ name: m.name, size: m.size })),
    merges,
    chatLogs: chat.filter((f) => f.name.endsWith('.jsonl')).length,
    texts: uploads.filter((u) => /\.(txt|md)$/.test(u.name)).map((u) => `uploads/${u.name}`),
    pdfs: uploads.filter((u) => /\.pdf$/i.test(u.name)).map((u) => `uploads/${u.name}`),
    research: await Promise.all(research.map(readResearch)),
  }
}

/** A research folder: its files, how many searches it has had, and what its screen.json says. */
export interface ResearchFolder {
  folder: string
  created?: string
  files: string[]
  runs: number
  /** items a model screened (not those skipped by similarity alone) */
  screened: number
  /** items you decided yourself, and of those, where you overrode the screener */
  mine: number
  overrides: number
  /** items with a summary */
  summaries: number
  /** the models that screened items here */
  by: string[]
  /** items a second screener read (papers screen --as second) */
  second: number
  /** items summarised from their full text (papers summarise --full-text) */
  fullText: number
  /** your own copies in the library (papers add) */
  added: number
  /** a class's pool: the students' research folders (papers pool) */
  pooled?: string[]
  /** what papers validate found: claims held back, and against a person's readings (papers confirm) */
  validated?: { claims: number; held: number; read?: number; wrong?: number; caught?: number; falseAlarms?: number }
}

async function readResearch(r: { folder: string; created?: string; runs?: unknown[]; pooled?: string[] }): Promise<ResearchFolder> {
  const files = (await listDir(`research/${r.folder}`)).map((f) => f.name)
  type D = { screen?: { decision: string; by: string; similarity?: true }; student?: { decision: string }; second?: unknown; summary?: { from: string }[] }
  let screen: Record<string, D> = {}
  try {
    screen = JSON.parse((await readFile(`research/${r.folder}/screen.json`)) ?? '{}') as Record<string, D>
  } catch {
    // a half-written screen.json: read again on the next change
  }
  const ds = Object.values(screen)
  // read by a model: not skipped by similarity alone (the ranker's name has "embed" in it)
  const byModel = ds.filter((d) => d.screen && !d.screen.similarity && !/embed/i.test(d.screen.by))
  const library = files.includes('library.jsonl') ? ((await readFile(`research/${r.folder}/library.jsonl`)) ?? '') : ''
  return {
    folder: r.folder,
    created: r.created,
    files,
    runs: r.runs?.length ?? 0,
    screened: byModel.length,
    mine: ds.filter((d) => d.student).length,
    overrides: byModel.filter((d) => d.student && d.student.decision !== d.screen!.decision).length,
    summaries: ds.filter((d) => d.summary?.length).length,
    by: [...new Set(byModel.map((d) => d.screen!.by))],
    second: ds.filter((d) => d.second).length,
    fullText: ds.filter((d) => d.summary?.some((c) => /page|characters|full text/.test(c.from))).length,
    added: (library.match(/"local":/g) ?? []).length,
    ...(r.pooled && { pooled: r.pooled }),
    ...(files.includes('validate.json') && { validated: await readFile(`research/${r.folder}/validate.json`).then((t) => JSON.parse(t ?? '{}') as ResearchFolder['validated']).catch(() => undefined) }),
  }
}

/** The base the -360m names promise; only a table's question sets get it without asking. */
const SMALL = 'HuggingFaceTB/SmolLM2-360M-Instruct'

/** Rows kept from a model's drafts (or written by a model on the Data tab), and drafts still to read. */
const kept = (d: DatasetManifest) => ({ kept: d.sources.filter((s) => s.kind === 'generated').reduce((a, s) => a + s.rows, 0), unreviewed: d.drafts?.unreviewed ?? 0 })
/** How many kept rows a drafting step needs before it is done. */
const KEEP = { voice: 100, dream: 100 }

/** What was made last, so a step's command names it. */
const last = <T extends { created?: unknown }>(xs: T[]): T | undefined => [...xs].sort((a, b) => String(a.created ?? '').localeCompare(String(b.created ?? ''))).pop()

/** The base Mawazo steers: the Ollama model its Modelfile starts from. */
const MAWAZO_STEER = 'smollm2:360m'
/**
 * Mawazo (Radhia Adam's project) as a route: steer with a Modelfile; then, if
 * chosen, rows written by hand → adapter → mawazo in Ollama; then, if chosen,
 * picks → pairs → prefer → mawazo-dpo. Every way ends in the widget's test and
 * the hand-in. The names are fixed, as the walkthrough has them.
 */
function mawazoRoute(h: Have, c: MawazoChoices): MawazoFacts {
  const inOllama = (m: string) => h.ollama.some((x) => x.name === m || x.name === `${m}:latest`)
  const short = c.trainBase.includes('1.7B') ? '1.7b' : '360m'
  const rows = 'mawazo-rows'
  const adapter = `${rows}-${short}`
  const prefs = `${adapter}-prefs`
  const dpo = `${prefs}-dpo`
  const set = h.data.find((d) => d.folder === rows)
  const count = set ? set.counts.train + set.counts.valid : 0
  const target = c.searchTerms ? KEEP.voice : 75
  const trained = h.adapters.find((a) => a.folder === adapter)
  const exported = (a: string) => h.models.some((m) => m.adapter === a)
  const prefSet = h.data.find((d) => d.folder === prefs)
  const pairs = prefSet ? prefSet.counts.train + prefSet.counts.valid : 0
  const model = { steer: 'mawazo-words', train: 'mawazo', prefer: 'mawazo-dpo' }[c.way]
  const handed = c.way === 'prefer' ? dpo : adapter

  const steer: Step[] = [
    { name: say('projects.mawazo.pull'), tab: 'models', node: 'models', commands: [joinWords(['ollama', 'pull', MAWAZO_STEER])], done: inOllama(MAWAZO_STEER), parts: [] },
    { name: say('projects.mawazo.modelfile'), tab: 'modelfile', node: 'modelfile', commands: [joinWords(['ollama', 'create', 'mawazo-words', '-f', 'workspace/modelfiles/mawazo-words.Modelfile'])], done: inOllama('mawazo-words'), fill: { modelfile: { base: MAWAZO_STEER } }, parts: [] },
    { name: say('projects.mawazo.compare'), tab: 'chat', node: 'chat', commands: [], done: inOllama('mawazo-words') && h.chatLogs > 0, fill: { chat: { models: [MAWAZO_STEER, 'mawazo-words'] } } },
  ]
  const train: Step[] = [
    {
      name: say('projects.mawazo.rows'),
      tab: 'data',
      node: 'data',
      commands: [joinWords(['data', 'new', rows]), `data append ${rows} '<row json>' --source corrections`],
      done: count >= target,
      result: c.searchTerms ? say('projects.mawazo.rowCount', { n: count, target, ask: target / 2, dirs: target / 4, terms: target / 4 }) : say('projects.mawazo.rowCountNoTerms', { n: count, target, ask: (target * 2) / 3, dirs: target / 3 }),
      fill: set ? { data: { pick: rows } } : { data: { pick: 'new', newName: rows } },
      parts: ['data.chosen', 'data.more', 'data.rows', 'data.ready'],
    },
    {
      name: say('projects.mawazo.split'),
      tab: 'data',
      node: 'data',
      commands: [joinWords(['data', 'split', rows, '--valid', c.valid])],
      done: !!set?.split && set.counts.valid >= 4,
      result: set?.split ? say('projects.mawazo.splitCount', { train: set.counts.train, valid: set.counts.valid }) : undefined,
      fill: set ? { data: { pick: rows } } : undefined,
      parts: ['data.chosen', 'data.ready'],
    },
    { name: say('projects.mawazo.train'), tab: 'train', node: 'train', commands: [joinWords(['train', adapter, '--data', rows, '--base', c.trainBase])], done: !!trained, fill: { train: { data: rows, name: adapter, base: c.trainBase } }, parts: [] },
    { name: say('projects.mawazo.export'), tab: 'adapters', node: 'adapters', commands: [joinWords(['export', adapter, '--name', 'mawazo'])], done: exported(adapter), parts: [] },
  ]
  const prefer: Step[] = [
    { name: say('projects.mawazo.pick'), tab: 'chat', node: 'chat', commands: [], done: pairs > 0, fill: { chat: { models: ['mawazo-words', 'mawazo'] } } },
    {
      name: say('projects.mawazo.pairs'),
      tab: 'data',
      node: 'data',
      commands: [joinWords(['data', 'new', prefs, '--format', 'preference']), joinWords(['data', 'split', prefs, '--valid', '0.2'])],
      done: pairs >= PAIRS && !!prefSet?.counts.valid,
      result: say('projects.voice.mode.pairCount', { n: pairs, target: PAIRS }),
      fill: prefSet ? { data: { pick: prefs } } : { data: { pick: 'new', newName: prefs } },
      parts: ['data.chosen', 'data.pairs', 'data.ready'],
    },
    { name: say('projects.mawazo.prefer'), tab: 'prefer', node: 'prefer', commands: [joinWords(['prefer', dpo, '--data', prefs, '--model', `workspace/fused/${adapter}`])], done: h.adapters.some((a) => a.folder === dpo), fill: { prefer: { data: prefs, model: `workspace/fused/${adapter}` } }, parts: [] },
    { name: say('projects.mawazo.exportDpo'), tab: 'adapters', node: 'adapters', commands: [joinWords(['export', dpo, '--name', 'mawazo-dpo'])], done: exported(dpo), parts: [] },
  ]

  const ready = inOllama(model)
  const zip = c.way === 'steer' ? undefined : c.handIn === 'fused' ? `fused-${handed}.zip` : `adapters-${handed}.zip`
  const zipped = !!zip && h.zips.includes(zip)
  const end: Step[] = [
    { name: say('projects.mawazo.widget'), tab: 'chat', node: 'widget', commands: [], done: ready && c.tried === model, view: 'mawazo-widget' },
    {
      name: c.way === 'steer' ? say('projects.mawazo.handInSteer') : say('projects.mawazo.handIn'),
      tab: 'share',
      // steered, what is handed in is the Modelfile itself
      node: c.way === 'steer' ? 'modelfile' : 'share',
      commands: c.way === 'steer' ? [] : [joinWords(['zip', `${c.handIn === 'fused' ? 'fused' : 'adapters'}/${handed}`])],
      done: c.way === 'steer' ? c.handed === model : zipped && (c.handIn === 'adapter' || c.handed === model),
      view: 'mawazo-handin',
    },
  ]
  const steps = [...steer, ...(c.way === 'steer' ? [] : train), ...(c.way === 'prefer' ? prefer : []), ...end]
  const offline = [want.pull(h, MAWAZO_STEER), ...(c.way === 'steer' ? [] : [want.base(h, c.trainBase)])]
  return { way: c.way, steps, model, ready, adapter: c.way === 'steer' ? undefined : handed, zip, zipped, offline }
}

/** The projects, with each step's commands filled in and marked done from what the workspace has. */
/**
 * A character's voice as a route: the steps the chosen approach takes through
 * the tabs, each on its box of the Start map, with its command filled in from
 * the decisions and the workspace, and done when the workspace has what it makes.
 */
function voiceRoute(h: Have, c: VoiceChoices): VoiceFacts {
  const texts = [...h.raw.filter((r) => !r.columns?.length).map((r) => ({ id: `raw/${r.folder}`, source: r.source })), ...h.texts.map((t) => ({ id: t }))]
  const chosen = c.texts.filter((t) => texts.some((x) => x.id === t))
  const fromText = (d: DatasetManifest) => d.format !== 'preference' && !!d.inputs?.some((i) => texts.some((t) => i === `workspace/${t.id}`))
  const writingSets = h.data.filter(fromText)
  // the rows: the set drafted from the chosen texts, or else the latest made from any text
  const first = (chosen[0] ?? texts[0]?.id ?? 'raw/<name>').split('/').pop()!.replace(/\.(txt|md)$/, '')
  // rows written by hand have no text as their input: found by the name the route gives them
  const rowsSet = writingSets.find((d) => chosen.length > 0 && chosen.every((t) => d.inputs?.includes(`workspace/${t}`))) ?? h.data.find((d) => d.folder === `${first}-qa`) ?? last(writingSets)
  const rows = rowsSet?.folder ?? `${first}-qa`
  const short = c.trainBase.includes('1.7B') ? '1.7b' : '360m'
  const voices = h.adapters.filter((a) => a.method !== 'dpo' && a.base === c.trainBase && (writingSets.some((d) => d.folder === a.data) || a.data === rowsSet?.folder))
  const voice = voices.find((a) => a.data === rows) ?? last(voices)
  const voiceName = voice?.folder ?? `${rows}-${short}`
  const exported = (adapter: string) => h.models.some((m) => m.adapter === adapter)
  const count = rowsSet ? (c.rows === 'draft' ? kept(rowsSet).kept : rowsSet.counts.train + rowsSet.counts.valid) : 0

  const imitate: Step[] = [
    {
      name: say('projects.voice.mode.texts'),
      tab: 'data',
      node: 'words',
      commands: [joinWords(['data', 'raw', 'gutenberg', '<book number>', '<name>'])],
      done: chosen.length > 0,
      result: chosen.length ? chosen.join(' · ') : say('projects.voice.mode.noTexts'),
      fill: { data: { pick: 'new' } },
      parts: ['data.raw'],
    },
    {
      name: c.rows === 'draft' ? say('projects.voice.rows') : say('projects.voice.mode.corrections'),
      tab: 'data',
      node: 'data',
      commands:
        c.rows === 'draft'
          ? [...(chosen.length ? chosen : ['raw/<name>']).map((t) => joinWords(['data', 'draft', rows, '--from', t, '--count', '150', '--model', 'qwen3:4b'])), joinWords(['data', 'split', rows, '--valid', '0.15'])]
          : [joinWords(['data', 'new', rows]), `data append ${rows} '<row json>' --source corrections`, joinWords(['data', 'split', rows, '--valid', '0.15'])],
      // Train takes a set once some rows are set aside to test with
      done: count >= KEEP.voice && !!rowsSet?.split,
      result: say('projects.voice.mode.rows', { n: count, target: KEEP.voice }),
      fill: rowsSet ? { data: { pick: rows } } : { data: { pick: 'new', newName: rows } },
      // drafted: the drafts to read, and the rows kept; by hand: the rows, and the generator's rows to edit and keep
      parts: c.rows === 'draft' ? ['data.chosen', 'data.drafts', 'data.rows', 'data.ready'] : ['data.chosen', 'data.more', 'data.rows', 'data.ready'],
    },
    { name: say('projects.voice.train'), tab: 'train', node: 'train', commands: [joinWords(['train', voiceName, '--data', rows, '--base', c.trainBase])], done: !!voice, fill: { train: { data: rows, name: voiceName, base: c.trainBase } }, parts: [] },
    { name: say('projects.voice.mode.export'), tab: 'adapters', node: 'adapters', commands: [joinWords(['export', voiceName])], done: !!voice && exported(voice.folder), parts: [] },
  ]

  // lean toward better: pairs chosen in Chat, then DPO on the base or on the voice trained above
  const prefSets = h.data.filter((d) => d.format === 'preference')
  const prefs = last(prefSets)?.folder ?? `${c.preferFrom === 'voice' ? voiceName : 'voice'}-prefs`
  const prefSet = prefSets.find((d) => d.folder === prefs)
  const pairs = prefSet ? prefSet.counts.train + prefSet.counts.valid : 0
  const startFrom = c.preferFrom === 'voice' ? `workspace/fused/${voiceName}` : c.trainBase
  const dpo = h.adapters.find((a) => a.method === 'dpo' && a.data === prefs)
  const dpoName = dpo?.folder ?? `${prefs}-dpo`
  const prefer: Step[] = [
    ...(c.preferFrom === 'voice' ? imitate : []),
    { name: say('projects.voice.mode.pick'), tab: 'chat', node: 'chat', commands: [], done: h.chatLogs > 0 || pairs > 0 },
    {
      name: say('projects.voice.mode.pairs'),
      tab: 'data',
      node: 'data',
      commands: [joinWords(['data', 'new', prefs, '--format', 'preference']), joinWords(['data', 'split', prefs, '--valid', '0.2'])],
      done: pairs >= PAIRS && !!prefSet?.counts.valid,
      result: say('projects.voice.mode.pairCount', { n: pairs, target: PAIRS }),
      fill: prefSet ? { data: { pick: prefs } } : { data: { pick: 'new', newName: prefs } },
      parts: ['data.chosen', 'data.pairs', 'data.ready'],
    },
    { name: say('projects.voice.mode.prefer'), tab: 'prefer', node: 'prefer', commands: [joinWords(['prefer', dpoName, '--data', prefs, '--model', startFrom])], done: !!dpo, fill: { prefer: { data: prefs, model: startFrom } }, parts: [] },
    { name: say('projects.voice.mode.export'), tab: 'adapters', node: 'adapters', commands: [joinWords(['export', dpoName])], done: !!dpo && exported(dpo.folder), parts: [] },
  ]

  // blend two: two voices on one base, then the merge
  const [a, b] = voices.slice(-2).map((v) => v.folder)
  const merge = h.merges.find((m) => voices.some((v) => v.folder === m.a) && voices.some((v) => v.folder === m.b))
  const mergeName = merge?.folder ?? `${a ?? 'voice-a'}-${b ?? 'voice-b'}-blend`
  const blend: Step[] = [
    ...imitate.slice(0, 3),
    { name: say('projects.voice.mode.second'), tab: 'train', node: 'train', commands: [joinWords(['train', '<second voice>', '--data', '<its rows>', '--base', c.trainBase])], done: voices.length >= 2, result: say('projects.voice.mode.voices', { n: voices.length }), parts: [] },
    { name: say('projects.voice.mode.merge'), tab: 'merge', node: 'merge', commands: [joinWords(['merge', mergeName, '--a', a ?? '<voice a>', '--b', b ?? '<voice b>', '--t', '0.5'])], done: !!merge, parts: [] },
    { name: say('projects.voice.mode.export'), tab: 'adapters', node: 'adapters', commands: [joinWords(['export', mergeName])], done: !!merge && exported(merge.folder), parts: [] },
  ]

  // change with words: the base in Ollama, then the Modelfile
  const here = h.ollama.some((m) => m.name === c.modelfileBase || m.name === `${c.modelfileBase}:latest`)
  const variants = h.models.filter((m) => !m.adapter)
  const modelfile: Step[] = [
    { name: say('projects.voice.mode.pull'), tab: 'models', node: 'models', commands: [joinWords(['ollama', 'pull', c.modelfileBase])], done: here, parts: [] },
    { name: say('projects.voice.modelfile'), tab: 'modelfile', node: 'modelfile', commands: [joinWords(['ollama', 'create', '<name>', '-f', 'workspace/modelfiles/<name>.Modelfile'])], done: variants.length > 0, fill: { modelfile: { base: c.modelfileBase } }, parts: [] },
  ]

  // the end of every route: the model made, in Chat; a variant beside the model it was made from
  const made: Record<Approach, string | undefined> = {
    imitate: voice && h.models.find((m) => m.adapter === voice.folder)?.model,
    prefer: dpo && h.models.find((m) => m.adapter === dpo.folder)?.model,
    blend: merge && h.models.find((m) => m.adapter === merge.folder)?.model,
    modelfile: last(variants)?.model,
  }
  const out = made[c.approach]
  const talk: Step = {
    name: say('projects.voice.mode.talk'),
    tab: 'chat',
    node: 'chat',
    commands: [],
    done: !!out && h.chatLogs > 0,
    result: out ?? say('projects.voice.mode.noModel'),
    fill: out ? { chat: { models: c.approach === 'modelfile' ? [c.modelfileBase, out] : [null, out] } } : undefined,
  }
  const steps = [...{ modelfile, imitate, prefer, blend }[c.approach], talk]
  return { approach: c.approach, steps, texts, ollama: h.ollama, voices: voices.map((v) => v.folder) }
}

/** How many of your own decisions a point of view needs: papers judge takes 10; 30 overrides make enough pairs for Prefer. */
const VIEW_DECIDED = 10

/** The data raw command that brings in each guide text from the library. */
const zhws = (title: string) => `https://zh.wikisource.org/w/index.php?title=${encodeURIComponent(title)}&action=raw`
export const LIBRARY_COMMAND: Record<LibraryText, string> = {
  'zhougong-jiemeng': joinWords(['data', 'raw', 'txt', zhws('周公解夢'), 'zhougong-jiemeng', '--license', 'public domain (Wikisource: PD-old)', '--about', '周公解夢, the Zhougong jiemeng: the folk dream book attributed to the Duke of Zhou, 27 sections, from Chinese Wikisource', '--page', 'https://zh.wikisource.org/wiki/周公解夢']),
  'wangfu-menglie': joinWords(['data', 'raw', 'txt', zhws('潛夫論/卷七'), 'wangfu-menglie', '--license', 'public domain (Wikisource)', '--about', '王符《潛夫論》卷七·夢列 (Wang Fu, Qianfu lun, chapter 28, the ten kinds of dream), in Chinese', '--page', 'https://zh.wikisource.org/wiki/潛夫論/卷七']),
  'liezi-zh': joinWords(['data', 'raw', 'txt', zhws('列子/周穆王篇'), 'liezi-zh', '--license', 'public domain (Wikisource)', '--about', '列子·周穆王, the Liezi, chapter 3, King Mu of Zhou: the six kinds of dream, in Chinese', '--page', 'https://zh.wikisource.org/wiki/列子/周穆王篇']),
  'liezi-dreams': joinWords(['data', 'raw', 'txt', 'https://en.wikisource.org/w/index.php?title=Taoist_teachings_from_the_book_of_Lieh_Tz%C5%AD/Book_3&action=raw', 'liezi-dreams', '--license', 'public domain: Lionel Giles, 1912 (Wikisource: PD-US)', '--about', "The Liezi, Book III, Dreams, in Lionel Giles's abridged translation (1912)", '--page', 'https://en.wikisource.org/wiki/Taoist_teachings_from_the_book_of_Lieh_Tz%C5%AD/Book_3']),
  zhuangzi: joinWords(['data', 'raw', 'gutenberg', '59709', 'zhuangzi']),
  'freud-dreams': joinWords(['data', 'raw', 'gutenberg', '66048', 'freud-dreams']),
  'jung-unconscious': joinWords(['data', 'raw', 'gutenberg', '65903', 'jung-unconscious']),
  kuunmong: joinWords(['data', 'raw', 'txt', 'https://archive.org/download/cu31924023333077/cu31924023333077_djvu.txt', 'kuunmong', '--license', "public domain: Gale's translation, published 1922", '--about', "Kim Man-jung, The Cloud Dream of the Nine (Kuunmong), tr. James S. Gale, 1922; Cornell's copy, read by OCR", '--page', 'https://archive.org/details/cu31924023333077']),
  'dream-incubation': joinWords(['data', 'raw', 'wikipedia', 'Dream_incubation', 'dream-incubation']),
}

/**
 * The dream reading as a route: the steps the decisions draw, each on its box
 * of the dream's schematic (DreamMode), with its command filled in from the
 * decisions and the workspace. Every route ends in the room: four rows of
 * cards, a visitor's choice, and its interpretation and variations.
 */
function dreamRoute(h: Have, c: DreamChoices): DreamFacts {
  const folder = h.dreams.find((d) => d.folder === c.name)
  const name = c.name
  const here = (m: string) => h.ollama.some((x) => x.name === m || x.name === `${m}:latest`)
  const prior = c.drawWith === 'prior' || c.cards === 'demo'
  const pull = [c.embed, ...(c.writer === 'none' ? [] : [c.writer])]
  const tools = ['kandinsky', 'siglip', ...(prior ? ['kandinsky-prior'] : [])]
  const sets = Object.fromEntries(QUALITIES.map((q) => [q, c.cards === 'demo' ? `${c.demo}-${q}` : c.sets[q] || `<${q}-pictures>`])) as Record<Quality, string>
  const texts = [...c.library.map((t) => `raw/${t}`), ...c.own]
  const missing = c.library.filter((t) => !h.raw.some((r) => r.folder === t))
  const flag = (k: string, v: string | number, fallback: string | number) => (v === fallback ? [] : [k, String(v)])
  const drawFlags = [...flag('--variations', c.variations, 2), ...drawFlagsOf(c, false)]
  const total = folder?.combinations ?? 256
  const key = QUALITIES.map((q) => c.combination[q]).join('-')
  const steps: Step[] = [
    {
      name: say('projects.dream.mode.models'),
      tab: 'models',
      node: 'models',
      commands: [...tools.filter((t) => !h.tools.includes(t)).map((t) => `model get ${t}`), ...pull.filter((m) => !here(m)).map((m) => joinWords(['ollama', 'pull', m]))],
      done: tools.every((t) => h.tools.includes(t)) && pull.every(here),
      result: say('projects.dream.mode.modelsResult', { models: [...tools, ...pull].join(', ') }),
      parts: [],
    },
    c.cards === 'demo'
      ? { name: say('projects.dream.mode.demo'), tab: 'segmentation', node: 'cards', commands: [joinWords(['dream', 'cards', c.demo])], done: QUALITIES.every((q) => (h.setSizes[`${c.demo}-${q}`] ?? 0) >= 4), view: 'dream-cards' }
      : { name: say('projects.dream.mode.own'), tab: 'segmentation', node: 'cards', commands: [], done: QUALITIES.every((q) => (h.setSizes[c.sets[q]] ?? 0) >= 2), view: 'dream-cards' },
    {
      name: say('projects.dream.mode.deck'),
      tab: 'segmentation',
      node: 'deck',
      commands: [joinWords(['dream', 'deck', name, ...QUALITIES.flatMap((q) => [`--${q}`, `images/${sets[q]}`])])],
      done: !!folder?.sets,
      result: folder?.combinations ? say('projects.dream.mode.deckResult', { n: folder.combinations }) : undefined,
      view: 'dream-deck',
    },
    {
      name: say('projects.dream.mode.texts'),
      tab: 'data',
      node: 'texts',
      commands: missing.map((t) => LIBRARY_COMMAND[t]),
      done: !missing.length,
      result: say('projects.dream.mode.textsResult', { texts: texts.map((t) => t.replace(/^(raw|uploads)\//, '')).join(', ') }),
      view: 'dream-texts',
    },
    {
      name: say('projects.dream.mode.guide'),
      tab: 'data',
      node: 'guide',
      commands: [joinWords(['dream', 'guide', name, ...texts, ...flag('--embed', c.embed, 'nomic-embed-text')])],
      done: !!folder?.guide && texts.every((t) => folder.guide!.includes(t)) && folder.guide.length === texts.length,
      result: folder?.guide ? say('projects.dream.mode.guideResult', { texts: folder.guide.join(', ') }) : undefined,
    },
    {
      name: say('projects.dream.mode.one'),
      tab: 'segmentation',
      node: 'interpret',
      commands: [joinWords(['dream', 'interpret', name, '--combination', key, ...flag('--model', c.writer, 'qwen3:4b'), ...(c.chinese ? ['--chinese'] : [])]), joinWords(['dream', 'draw', name, '--combination', key, ...drawFlags])],
      done: (folder?.drawn ?? 0) > 0 && (folder?.interpreted ?? 0) > 0,
      view: 'dream-combination',
    },
    ...(c.ahead === 'all'
      ? [
          {
            name: say('projects.dream.mode.all'),
            tab: 'segmentation' as const,
            node: 'draw',
            commands: [joinWords(['dream', 'interpret', name, '--all', ...flag('--model', c.writer, 'qwen3:4b'), ...(c.chinese ? ['--chinese'] : [])]), joinWords(['dream', 'draw', name, '--all', ...drawFlags])],
            done: !!folder && (folder.interpreted ?? 0) >= total && (folder.drawn ?? 0) >= total,
            result: folder ? say('projects.dream.mode.allResult', { interpreted: folder.interpreted ?? 0, drawn: folder.drawn ?? 0, total }) : undefined,
          },
        ]
      : []),
    {
      name: say('projects.dream.mode.room'),
      tab: 'segmentation',
      node: 'room',
      commands: [joinWords(['dream', 'choose', name, '--who', '1', '--what', '2', '--when', '3', '--where', '4']), joinWords(['dream', 'respond', name, ...flag('--model', c.writer, 'qwen3:4b'), ...drawFlags, ...(c.readWords ? ['--read-words'] : []), ...(c.chinese ? ['--chinese'] : [])]), joinWords(['dream', 'average', name])],
      done: !!h.dreamState[name]?.response,
      link: folder ? { path: `#room/${name}`, label: say('projects.dream.open') } : undefined,
      view: 'dream-room',
    },
  ]
  return {
    steps,
    folder,
    sets: Object.entries(h.setSizes).map(([f, n]) => ({ folder: f, pictures: n })),
    raw: h.raw.map((r) => r.folder),
    uploads: h.texts,
    ollama: h.ollama,
    tools: h.tools,
    offline: [...tools.map((t) => want.tool(h, t)), ...pull.map((m) => want.pull(h, m)), ...c.library.map((t) => want.text(h, t, LIBRARY_COMMAND[t])), want.python(h, ['latent', 'mood'])],
  }
}

/**
 * The trained dream reader as a route: the same dream, made by the student
 * through Variable Machine's own tabs. A ready-made model (the teacher) reads
 * every combination; its readings become rows (read on the Data tab, or kept
 * unread); a small model of her choosing is trained on them and exported; it
 * reads every combination again. Someone's own drawings, made into a latent
 * image and trained (a LoRA for Kandinsky's decoder), give the variations
 * their style. The room uses both, and the reader can be packaged to share.
 */
function trainedRoute(h: Have, c: DreamChoices): DreamFacts {
  const ready = dreamRoute(h, { ...c, writer: c.teacher })
  const folder = ready.folder
  const name = c.name
  const total = folder?.combinations ?? 256
  const by = folder?.byModel ?? {}
  const here = (m: string) => h.ollama.some((x) => x.name === m || x.name === `${m}:latest`)
  const set = h.data.find((d) => d.folder === c.readerSet)
  const kept = set ? set.counts.train + set.counts.valid : 0
  const target = Math.min(KEEP.dream, total)
  const adapter = h.adapters.find((a) => a.folder === c.reader)
  const exported = !!adapter && here(c.reader)
  const latent = h.latents.find((l) => l.folder === styleName(c))
  const styleOn = c.style === 'drawings'
  const drawnBefore = (folder?.drawn ?? 0) > 0
  const drawFlags = [...(c.variations === 2 ? [] : ['--variations', String(c.variations)]), ...drawFlagsOf(c, true)]
  // models, cards, deck, texts and guide are the ready-made card's own steps
  const steps: Step[] = [...ready.steps.slice(0, 5)]
  steps.push({
    name: say('projects.dreamTrained.mode.teacher', { teacher: c.teacher }),
    tab: 'segmentation',
    node: 'interpret',
    commands: [joinWords(['dream', 'interpret', name, '--all', '--model', c.teacher, ...(c.chinese ? ['--chinese'] : [])])],
    done: (by[c.teacher] ?? 0) + (by[c.reader] ?? 0) >= total,
    result: folder ? say('projects.dreamTrained.mode.teacherResult', { n: by[c.teacher] ?? 0, total, teacher: c.teacher }) : undefined,
    view: 'dream-combination',
  })
  steps.push({
    name: say('projects.dreamTrained.mode.rows'),
    tab: 'data',
    node: 'rows',
    commands: [joinWords(['dream', 'rows', name, c.readerSet, ...(c.teacher === 'qwen3:4b' ? [] : ['--by', c.teacher]), ...(c.rows === 'keep' ? ['--keep'] : [])]), joinWords(['data', 'split', c.readerSet, '--valid', '0.2'])],
    done: kept >= (c.rows === 'keep' ? 1 : target) && !!set?.split,
    result: set ? say('projects.dreamTrained.mode.rowsResult', { kept, target, unread: set.drafts?.unreviewed ?? 0 }) : undefined,
    fill: set ? { data: { pick: c.readerSet } } : { data: { pick: 'new', newName: c.readerSet } },
    parts: c.rows === 'read' ? ['data.chosen', 'data.drafts', 'data.rows', 'data.ready'] : ['data.chosen', 'data.rows', 'data.ready'],
  })
  steps.push({
    name: say('projects.dreamTrained.mode.train'),
    tab: 'train',
    node: 'train',
    // rows of about 2,000 tokens. The set-aside loss was lowest after about two passes over 205 rows (step 100 at
    // batch 4, in three runs of the 0.5B); --keep best keeps that step, with room past it
    commands: [joinWords(['train', c.reader, '--data', c.readerSet, '--base', c.base, '--max-seq', '3072', '--iters', '200', '--keep', 'best'])],
    done: !!adapter,
    result: adapter?.kept ? say('projects.dreamTrained.mode.trainKept', { iter: adapter.kept.iter, iters: adapter.iters ?? 0, loss: adapter.kept.valLoss }) : undefined,
    fill: { train: { data: c.readerSet, name: c.reader, base: c.base } },
    parts: [],
  })
  steps.push({ name: say('projects.dreamTrained.mode.export'), tab: 'adapters', node: 'adapters', commands: [joinWords(['export', c.reader])], done: exported, result: exported ? c.reader : undefined, parts: [] })
  steps.push({
    name: say('projects.dreamTrained.mode.again', { reader: c.reader }),
    tab: 'segmentation',
    node: 'interpret',
    commands: [joinWords(['dream', 'interpret', name, '--all', '--again', '--model', c.reader, ...(c.chinese ? ['--chinese'] : [])])],
    done: (by[c.reader] ?? 0) >= total,
    result: folder && exported ? say('projects.dreamTrained.mode.againResult', { n: by[c.reader] ?? 0, total, reader: c.reader }) : undefined,
    view: 'dream-combination',
  })
  if (styleOn) {
    steps.push({
      name: say('projects.dreamTrained.mode.drawings'),
      tab: 'segmentation',
      node: 'drawings',
      // a demo set (demo-…) is drawn by dream drawings; someone's own drawings are uploaded in the step
      commands: [...(c.drawings.startsWith('demo') && !(h.setSizes[c.drawings] ?? 0) ? [joinWords(['dream', 'drawings', c.drawings])] : []), joinWords(['latent', 'make', styleName(c), `images/${c.drawings}`]), joinWords(['latent', 'train', styleName(c)])],
      done: !!latent?.trained,
      result: latent?.check ? say('projects.dreamTrained.mode.drawingsResult', { n: latent.check.pictures, trained: latent.trained ? say('projects.dreamTrained.mode.trainedYes') : say('projects.dreamTrained.mode.trainedNo') }) : say('projects.dreamTrained.mode.drawingsNeed', { n: h.setSizes[c.drawings] ?? 0 }),
      view: 'dream-drawings',
    })
  }
  steps.push({
    name: say('projects.dreamTrained.mode.draw'),
    tab: 'segmentation',
    node: 'draw',
    commands: [joinWords(['dream', 'draw', name, '--all', ...drawFlags, ...(drawnBefore ? ['--again'] : [])])],
    done: (folder?.drawn ?? 0) >= total && (!styleOn || (folder?.styled ?? 0) >= total),
    result: folder ? say('projects.dreamTrained.mode.drawResult', { drawn: folder.drawn ?? 0, styled: folder.styled ?? 0, total }) : undefined,
    view: 'dream-combination',
  })
  steps.push({
    name: say('projects.dream.mode.room'),
    tab: 'segmentation',
    node: 'room',
    commands: [joinWords(['dream', 'choose', name, '--who', '1', '--what', '2', '--when', '3', '--where', '4']), joinWords(['dream', 'respond', name, '--model', exported ? c.reader : c.teacher, ...drawFlags, ...(c.readWords ? ['--read-words'] : []), ...(c.chinese ? ['--chinese'] : [])]), joinWords(['dream', 'average', name])],
    done: !!h.dreamState[name]?.response && (by[c.reader] ?? 0) > 0,
    link: folder ? { path: `#room/${name}/trained`, label: say('projects.dream.open') } : undefined,
    view: 'dream-room',
  })
  // the reader goes as its adapter and its rows, each zipped with its record and licence (package is for tables and judges)
  steps.push({ name: say('projects.dreamTrained.mode.package'), tab: 'share', node: 'share', commands: [joinWords(['zip', `adapters/${c.reader}`]), joinWords(['zip', `data/${c.readerSet}`])], done: h.zips.includes(`adapters-${c.reader}.zip`), parts: [] })
  // the demo drawings are drawn from words, with Kandinsky's prior
  const prior = styleOn && c.drawings.startsWith('demo') && !ready.offline.some((x) => x.name === 'kandinsky-prior')
  return { ...ready, steps, trained: true, offline: [...ready.offline, ...(prior ? [want.tool(h, 'kandinsky-prior')] : []), want.base(h, c.base)] }
}

/**
 * The research bot as a route: the steps the decisions draw, each on its box
 * of the research bot's schematic (ResearchMode), with its command filled in
 * from the decisions and the workspace, and done when the workspace has what
 * it makes. Every route ends where the research bot is used: a reading list.
 */
/** A card that follows the research bot on a topic of its own: the topic, seeds and folder its new search starts from. */
interface ResearchPreset {
  topic: string
  seeds: string[]
  folder: string
}

function researchRoute(h: Have, c: ResearchChoices, preset?: ResearchPreset): ResearchFacts {
  // the research followed: the one chosen under "which research"; none while a new one is still to be searched
  const folder = h.research.find((r) => r.folder === (c.folder || preset?.folder))
  const name = folder?.folder ?? (c.folder || preset?.folder || '')
  const at = name || '<name>'
  const here = (m: string) => h.ollama.some((x) => x.name === m || x.name === `${m}:latest`)
  const flag = (k: string, v: string, fallback: string) => (v === fallback ? [] : [k, v])
  const parts = (...p: string[]) => ['data.papers', 'papers.pick', ...p]
  const listed = !!folder?.files.includes('reading-list.md')

  // the checker model of papers validate is qwen3:4b
  const need = [...new Set([c.writer, c.ranker, c.screener, ...(c.second ? [c.secondScreener] : []), ...(c.summaries ? [c.summariser] : []), 'qwen3:4b'])]
  // the sources besides scholarship, each its own flag, given on every run, since a run's flags replace the last run's (every search covers all four fields)
  const sourceFlags = c.sources.flatMap((s) => SOURCE_FLAG[s] ?? [])
  const lib = (k: 'proxy' | 'keys' | 'copies') => c.library.includes(k)
  const steps: Step[] = [
    {
      name: say('projects.research.mode.models'),
      tab: 'models',
      node: 'models',
      commands: need.map((m) => joinWords(['ollama', 'pull', m])),
      done: need.every(here),
      result: need.filter((m) => !here(m)).length ? say('projects.research.mode.missing', { models: need.filter((m) => !here(m)).join(', ') }) : undefined,
      parts: [],
    },
    ...(lib('keys')
      ? [
          {
            name: say('projects.research.mode.keys'),
            tab: 'data' as const,
            node: 'papers',
            commands: ['papers keys'],
            // the keys file is outside the workspace, where this page can't look: the step is done once the search has run, keys or not
            done: !!folder,
            result: say('projects.research.mode.keysResult'),
            fill: { data: { pick: 'new' } },
            parts: parts('papers.intro'),
          },
        ]
      : []),
    {
      name: say('projects.research.mode.search'),
      tab: 'data',
      node: 'search',
      commands: folder
        ? [joinWords(['papers', 'search', name, ...sourceFlags, ...flag('--model', c.writer, 'qwen3:4b')])]
        : [joinWords(['papers', 'search', at, '--topic', preset?.topic ?? '<topic>', ...(preset?.seeds ?? ['<doi>', '<doi>']).flatMap((d) => ['--seed', d]), ...(c.sources.includes('feeds') ? ['--feed', '<address>'] : []), ...sourceFlags, ...(c.sources.includes('patents') && !preset ? ['--patent', '<number>'] : []), ...flag('--model', c.writer, 'qwen3:4b')])],
      done: !!folder,
      result: folder ? say('projects.research.mode.searched', { folder: name, runs: folder.runs }) : undefined,
      fill: { data: { pick: 'new' } },
      parts: parts('papers.intro', 'papers.search'),
    },
    ...(lib('copies')
      ? [
          {
            name: say('projects.research.mode.add'),
            tab: 'data' as const,
            node: 'papers',
            commands: (h.pdfs.length ? h.pdfs : ['uploads/<file>.pdf']).slice(0, 3).map((p) => joinWords(['papers', 'add', at, p])),
            done: !!folder?.added,
            result: folder ? say('projects.research.mode.added', { n: folder.added }) : undefined,
            fill: { data: { pick: 'new' } },
            parts: parts('papers.items'),
          },
        ]
      : []),
    {
      name: say('projects.research.mode.screen'),
      tab: 'data',
      node: 'screen',
      commands: [joinWords(['papers', 'screen', at, ...flag('--top', String(c.top), '40'), ...flag('--model', c.screener, 'qwen3:4b'), ...flag('--embed', c.ranker, 'nomic-embed-text')])],
      done: !!folder?.screened,
      result: folder ? say('projects.research.mode.screened', { n: folder.screened }) : undefined,
      fill: { data: { pick: 'new' } },
      parts: parts('papers.about', 'papers.screen'),
    },
    ...(c.second
      ? [
          {
            name: say('projects.research.mode.second'),
            tab: 'data' as const,
            node: 'screen',
            commands: [joinWords(['papers', 'screen', at, '--as', 'second', '--model', c.secondScreener])],
            done: !!folder?.second,
            result: folder ? say('projects.research.mode.secondRead', { n: folder.second }) : undefined,
            fill: { data: { pick: 'new' } },
            parts: parts('papers.screen'),
          },
        ]
      : []),
    {
      name: say('projects.research.mode.decide'),
      tab: 'data',
      node: 'you',
      commands: [joinWords(['papers', 'decide', at, '<key>', 'keep']), joinWords(['papers', 'decide', at, '<key>', 'skip'])],
      done: !folder ? false : c.take === 'list' ? folder.mine > 0 : c.trainFrom === 'all' ? folder.mine >= VIEW_DECIDED : folder.overrides >= PAIRS,
      result: folder ? say('projects.research.mode.decided', { mine: folder.mine, overrides: folder.overrides, target: c.take === 'list' ? 1 : c.trainFrom === 'all' ? VIEW_DECIDED : PAIRS }) : undefined,
      fill: { data: { pick: 'new' } },
      parts: parts('papers.items'),
    },
    ...(c.second
      ? [
          {
            name: say('projects.research.mode.check'),
            tab: 'data' as const,
            node: 'you',
            commands: [joinWords(['papers', 'check', at])],
            done: !!folder?.files.includes('check.json'),
            fill: { data: { pick: 'new' } },
            parts: parts('papers.items'),
          },
        ]
      : []),
    ...(c.summaries
      ? [
          {
            name: c.fullText ? say('projects.research.mode.summariseFull') : say('projects.research.mode.summarise'),
            tab: 'data' as const,
            node: 'list',
            commands: [joinWords(['papers', 'summarise', at, ...(c.fullText ? ['--full-text'] : []), ...flag('--model', c.summariser, 'qwen3:4b')])],
            done: c.fullText ? !!folder?.fullText : !!folder?.summaries,
            fill: { data: { pick: 'new' } },
            parts: parts('papers.list'),
          },
        ]
      : []),
    {
      name: say('projects.research.mode.validate'),
      tab: 'data',
      node: 'validate',
      commands: [joinWords(['papers', 'validate', at])],
      done: !!folder?.files.includes('validate.json'),
      result: folder?.validated ? [say('projects.research.mode.validated', { held: folder.validated.held, claims: folder.validated.claims }), folder.validated.read ? say('projects.research.mode.validatedRead', { read: folder.validated.read, caught: folder.validated.caught ?? 0, wrong: folder.validated.wrong ?? 0, alarms: folder.validated.falseAlarms ?? 0 }) : ''].filter(Boolean).join(' · ') : undefined,
      fill: { data: { pick: 'new' } },
      parts: parts('papers.list'),
    },
    {
      name: c.take === 'list' ? say('projects.research.mode.read') : say('projects.research.mode.list'),
      tab: 'data',
      node: 'list',
      commands: [joinWords(['papers', 'list', at, ...(lib('proxy') ? ['--proxy', '<your library’s prefix>'] : []), '--bridges-first'])],
      done: listed,
      fill: { data: { pick: 'new' } },
      parts: parts('papers.list'),
    },
  ]
  const offline = [...need.map((m) => want.pull(h, m)), ...(c.take === 'view' ? [want.base(h, c.base)] : [])]
  if (c.take === 'list') return { steps, folder, folders: h.research.map((r) => r.folder), ollama: h.ollama, offline }

  // a class: the students' decisions pooled into one folder first, and the point of view learns from that
  const pool = c.whose === 'class' ? h.research.find((r) => r.pooled?.includes(name)) : undefined
  const from = c.whose === 'class' ? (pool?.folder ?? `${at}-class`) : at
  if (c.whose === 'class')
    steps.push({
      name: say('projects.research.mode.pool'),
      tab: 'data',
      node: 'you',
      commands: [joinWords(['unzip', 'shared/research-<classmate>.zip']), joinWords(['papers', 'pool', from, '--from', at, ...(pool?.pooled?.filter((p) => p !== name).flatMap((p) => ['--from', p]) ?? ['--from', '<classmate>'])]), joinWords(['papers', 'check', from])],
      done: !!pool,
      result: pool ? say('projects.research.mode.pooled', { n: pool.pooled!.length, decided: pool.mine }) : undefined,
      fill: { data: { pick: 'new' } },
      parts: parts('papers.items'),
    })

  // a point of view: the decisions as a set, then trained on all of them (Train) or only on where they overrode the screener (Prefer)
  const set = `${from}-view`
  const prefs = `${set}-prefs`
  const short = c.base.includes('1.7B') ? '1.7b' : '360m'
  const sets = h.data.filter((d) => d.research?.folder === (c.whose === 'class' ? from : name))
  const viewSet = sets.find((d) => d.format === 'chat')
  const prefSet = sets.find((d) => d.format === 'preference')
  const trainOn = c.trainFrom === 'all' ? viewSet : prefSet
  const adapter = h.adapters.find((a) => a.data === trainOn?.folder && a.base === c.base && (c.trainFrom === 'all') === (a.method !== 'dpo'))
  const pov = adapter?.folder ?? (c.trainFrom === 'all' ? `${viewSet?.folder ?? set}-${short}` : `${prefSet?.folder ?? prefs}-${short}`)
  const model = adapter && h.models.find((m) => m.adapter === adapter.folder)?.model
  const use = model ?? pov
  steps.push({
    name: say('projects.research.mode.set'),
    tab: 'data',
    node: 'data',
    commands: [joinWords(['papers', 'judge', from, set]), joinWords(['data', 'split', viewSet?.folder ?? set, '--valid', '0.2']), ...(c.trainFrom === 'overrides' ? [joinWords(['data', 'split', prefSet?.folder ?? prefs, '--valid', '0.2'])] : [])],
    done: !!trainOn?.split,
    result: viewSet ? say('projects.research.mode.setMade', { rows: viewSet.counts.train + viewSet.counts.valid, pairs: prefSet ? prefSet.counts.train + prefSet.counts.valid : 0 }) : undefined,
    fill: { data: { pick: 'new' } },
    parts: parts('papers.judge'),
  })
  if (c.trainFrom === 'all')
    steps.push({ name: say('projects.research.mode.train'), tab: 'train', node: 'train', commands: [joinWords(['train', pov, '--data', viewSet?.folder ?? set, '--base', c.base])], done: !!adapter, fill: { train: { data: viewSet?.folder ?? set, name: pov, base: c.base } }, parts: [] })
  else
    steps.push({ name: say('projects.research.mode.prefer'), tab: 'prefer', node: 'prefer', commands: [joinWords(['prefer', pov, '--data', prefSet?.folder ?? prefs, '--model', c.base])], done: !!adapter, fill: { prefer: { data: prefSet?.folder ?? prefs, model: c.base } }, parts: [] })
  steps.push({ name: say('projects.research.mode.export'), tab: 'adapters', node: 'adapters', commands: [joinWords(['export', pov])], done: !!model, result: model, parts: [] })
  if (c.folderOfItsOwn)
    steps.push({ name: say('projects.research.mode.package'), tab: 'share', node: 'share', commands: [joinWords(['package', use]), joinWords(['zip', `packages/${use}`])], done: !!model && h.packages.includes(model), parts: [] })
  steps.push({
    name: say('projects.research.mode.use'),
    tab: 'data',
    node: 'list',
    commands: [joinWords(['papers', 'search', at]), joinWords(['papers', 'screen', at, '--model', use]), joinWords(['papers', 'list', at])],
    done: !!model && !!folder?.by.includes(model),
    fill: { data: { pick: 'new' } },
    parts: parts('papers.items', 'papers.list'),
  })
  return { steps, folder, folders: h.research.map((r) => r.folder), ollama: h.ollama, view: model, offline }
}

/**
 * The latent image as a route: the steps the decisions draw, each on its box
 * of the latent image's schematic (LatentMode). The diffusion model first (a
 * 9 GB download), then the pictures, the texts that frame it, the latent image
 * itself, the decoder trained on the set's look if chosen, and the gallery
 * page, where the route ends: every picture measured against the latent image,
 * with the media theory beside each part.
 */
function latentRoute(h: Have, c: LatentChoices): LatentFacts {
  const example = c.pictures === 'example'
  const shots = example ? EXAMPLE_SET : c.set || 'screenshots'
  const museum = c.pictures === 'museum'
  const collection = museum ? 'hiroshige' : `${shots}-pictures`
  const has = (set: string) => h.imageSets.find((s) => s.folder === set)
  const latent = h.latents.find((l) => l.folder === collection)
  const against = c.against || collection
  const measured = h.outputs.find((o) => o.folder === `${against}-${collection}`)
  const holds = (ok: boolean) => (ok ? say('projects.latent.stable') : say('projects.latent.unstable'))
  const own = h.raw.filter((r) => r.source === 'file').map((r) => r.folder)
  const texts = MEDIA_TEXTS.filter((t) => c.texts.includes(t.id))
  const lat = (f: string) => `latents/${collection}/${f}`
  const taesd = c.diffusion === 'taesd'
  const steps: Step[] = [
    c.diffusion === 'kandinsky'
      ? {
          name: example ? say('projects.latent.mode.modelPrior') : say('projects.latent.mode.model'),
          tab: 'models',
          node: 'made-images',
          // the example is drawn from words: Kandinsky's prior too
          commands: example ? ['model get kandinsky', 'model get kandinsky-prior'] : ['model get kandinsky'],
          done: h.tools.includes('kandinsky') && (!example || h.tools.includes('kandinsky-prior')),
          parts: [],
        }
      : { name: say('projects.latent.mode.taesd'), tab: 'models', node: 'made-images', commands: ['model get taesd'], done: h.tools.includes('taesd'), parts: [] },
    example
      ? {
          name: say('projects.latent.mode.example'),
          tab: 'segmentation',
          node: 'photos',
          commands: [joinWords(['latent', 'example', EXAMPLE_SET])],
          about: 25 * 60,
          done: !!has(EXAMPLE_SET),
          fill: { look: { set: EXAMPLE_SET, lock: true } },
          parts: ['look.sets'],
        }
      : museum
      ? {
          name: say('projects.latent.mode.museum'),
          tab: 'segmentation',
          node: 'photos',
          commands: [joinWords(['look', 'museum', 'Utagawa Hiroshige', 'hiroshige', '--limit', '100'])],
          done: !!has('hiroshige'),
          fill: { look: { set: 'hiroshige', lock: true } },
          parts: ['look.sets'],
        }
      : {
          name: say('projects.latent.mode.upload', { set: shots }),
          tab: 'segmentation',
          node: 'photos',
          commands: [],
          done: !!has(shots),
          fill: { look: { set: shots, license: say('projects.latent.mode.license'), make: true, lock: true } },
          parts: ['look.sets'],
        },
  ]
  if (!museum)
    steps.push({
      name: say('projects.latent.mode.crop'),
      tab: 'segmentation',
      node: 'crop',
      // each screenshot is looked at on its own, a grid or one picture; cutting again puts the last cut in the Trash
      commands: [joinWords(['latent', 'crop', `images/${shots}`, collection])],
      about: 15,
      done: !!has(collection)?.crop,
      result: has(collection)?.about,
      // the screenshots until they are cut; then the pictures cut from them
      fill: { look: { set: has(collection) ? collection : shots, lock: true } },
      parts: ['look.sets'],
    })
  steps.push({
    name: say('projects.latent.mode.texts'),
    tab: 'data',
    node: 'words',
    commands: texts.map((t) => joinWords(['data', 'raw', ...t.args, t.name])),
    done: texts.every((t) => h.raw.some((r) => r.folder === t.name)),
    result: texts.length ? say('projects.latent.mode.textsHere', { n: texts.filter((t) => h.raw.some((r) => r.folder === t.name)).length, of: texts.length }) : say('projects.latent.mode.noTexts'),
    fill: { data: { pick: 'new' } },
    parts: ['data.raw'],
  })
  if (c.own)
    steps.push({
      name: say('projects.latent.mode.own'),
      tab: 'data',
      node: 'words',
      commands: [joinWords(['data', 'raw', 'file', 'uploads/<file>', '<name>', '--license', say('data.rawFile.mine')])],
      done: own.length > 0,
      result: own.length ? own.join(' · ') : undefined,
      fill: { data: { pick: 'new' } },
      parts: ['data.rawFile'],
    })
  steps.push({
    name: say('projects.latent.mode.make'),
    tab: 'segmentation',
    node: 'latent',
    commands: [joinWords(['latent', 'make', collection, `images/${collection}`, ...(taesd ? ['--with', 'taesd'] : [])])],
    about: taesd ? 30 : 4 * 60,
    done: !!latent,
    result: latent?.check
      ? say('projects.latent.checked', { n: latent.check.pictures, centre: latent.check.centreAcrossHalves.toFixed(3), centreSays: holds(latent.check.centreStable), axis: latent.check.axis1AcrossHalves.toFixed(2), axisSays: holds(latent.check.axesStable) })
      : undefined,
    // four ways to make the set's picture: drawn from its centre, the pixel average, the composite of the nearest, the average in the decoder's codes
    show: latent
      ? [
          { path: lat('latent.png'), label: say('projects.latent.mode.showLatent') },
          ...(latent.model === 'taesd' ? [{ path: lat('latent-median.png'), label: say('projects.latent.mode.showMedian') }] : []),
          { path: lat('pixel-average.png'), label: say('projects.latent.mode.showPixels') },
          ...(latent.ways ? [{ path: lat('composite.png'), label: say('projects.latent.mode.showComposite') }] : []),
          // with TAESD the latent image is already the average of the codes, decoded
          ...(latent.ways && latent.model !== 'taesd' ? [{ path: lat('codes-average.png'), label: say('projects.latent.mode.showCodes') }] : []),
        ]
      : undefined,
    fill: { look: { set: collection, lock: true } },
    parts: ['look.sets'],
  })
  if (c.look === 'set' && !taesd)
    steps.push({
      name: say('projects.latent.mode.train'),
      tab: 'segmentation',
      node: 'decoder',
      commands: [joinWords(['latent', 'train', collection])],
      about: 30 * 60,
      done: !!latent?.trained,
      result: latent?.trained ? say('projects.latent.trainedIn', { steps: latent.trained.steps, minutes: latent.trained.minutes }) : undefined,
      show: latent?.trained ? [{ path: lat('latent-trained.png'), label: say('projects.latent.mode.showTrained') }, { path: lat('latent.png'), label: say('projects.latent.mode.showLatent') }] : undefined,
      parts: [],
    })
  // what recurs in the set, then the walk out to it (or to words, a sentence, a picture)
  const themeList = latent?.themes?.list ?? []
  steps.push({
    name: say('projects.latent.mode.themes'),
    tab: 'segmentation',
    node: 'latent',
    commands: [joinWords(['latent', 'themes', collection])],
    about: 2 * 60,
    done: !!latent?.themes,
    result: latent?.themes ? say('projects.latent.mode.themesHere', { n: themeList.length, words: latent.themes.words.join(', ') || '–' }) : undefined,
    show: themeList.slice(0, 4).flatMap((t) => [
      { path: t.composite, label: say('projects.latent.mode.themeComposite', { n: t.n, size: t.size, words: t.words.join(', ') || '–' }) },
      { path: t.drawn, label: say('projects.latent.mode.themeDrawn', { n: t.n }) },
    ]),
    parts: [],
  })
  const to = walkTarget(c)
  const walked = latent?.walks?.includes(walkSlug(to))
  // TAESD walks to a theme or a picture; words and sentences are read in Kandinsky's numbers
  if (!taesd || c.walk === 'theme' || c.walk === 'picture')
  steps.push({
    name: say('projects.latent.mode.walk'),
    tab: 'segmentation',
    node: 'latent',
    commands: [joinWords(['latent', 'walk', collection, '--to', to])],
    about: taesd ? 10 : (latent?.trained ? 20 : 10) * 24,
    done: !!walked,
    show: walked ? [{ path: lat(`walks/${walkSlug(to)}.webp`), label: say('projects.latent.mode.showWalk', { to }) }] : undefined,
    parts: [],
  })
  steps.push({
    name: say('projects.latent.mode.gallery'),
    tab: 'segmentation',
    node: 'gallery',
    commands: [joinWords(['latent', 'gallery', collection, `images/${against}`])],
    about: 3 * 60,
    done: !!measured,
    link: measured ? { path: `outputs/${measured.folder}/gallery.html`, label: say('projects.latent.open') } : undefined,
    fill: { look: { set: against, lock: true } },
    parts: ['look.sets'],
  })
  // the room: the installation's own page; it reads the texts brought in, and your own writing if chosen
  // only the texts brought in: one chosen but not in workspace/raw would stop the command
  const broughtIn = (n: string) => h.raw.some((r) => r.folder === n)
  const notIn = texts.filter((t) => !broughtIn(t.name))
  const missing = notIn.map((t) => t.name)
  const reads = [...texts.map((t) => t.name).filter(broughtIn), ...(c.own ? own : [])]
  // a room made with other texts than the ones chosen now is made again, so a new combination of texts opens its own reading
  const roomTexts = latent?.room?.texts ?? []
  const sameTexts = roomTexts.length === reads.length && reads.every((t) => roomTexts.includes(t))
  steps.push({
    name: say('projects.latent.mode.room'),
    tab: 'segmentation',
    node: 'room',
    // a text not brought in yet can be, from here, before the room is made
    commands: [...notIn.map((t) => joinWords(['data', 'raw', ...t.args, t.name])), joinWords(['latent', 'room', collection, ...reads])],
    about: 75,
    done: !!latent?.room && sameTexts,
    result: [
      latent?.room ? say('projects.latent.mode.roomTexts', { n: latent.room.texts.length, texts: latent.room.texts.join(' · ') || '–' }) : '',
      missing.length ? say('projects.latent.mode.roomMissing', { texts: missing.join(' · ') }) : '',
      latent?.room && !sameTexts ? say('projects.latent.mode.roomOtherTexts') : '',
    ].filter(Boolean).join(' · ') || undefined,
    link: latent?.room ? { path: `#latent-room/${collection}`, label: say('projects.latent.openRoom') } : undefined,
    parts: [],
  })
  // Kandinsky's prior reads words: the example, the themes' words and a walk to words or a sentence
  const offline = [
    ...(taesd ? [want.tool(h, 'taesd')] : [want.tool(h, 'kandinsky'), ...(example || c.walk !== 'picture' ? [want.tool(h, 'kandinsky-prior')] : [])]),
    ...(museum ? [{ name: 'hiroshige', here: !!has('hiroshige'), line: joinWords(['look', 'museum', 'Utagawa Hiroshige', 'hiroshige', '--limit', '100']) }] : []),
    ...texts.map((t) => want.text(h, t.name, joinWords(['data', 'raw', ...t.args, t.name]))),
    // the room finds the passages nearest each picture with an embedding model
    ...(texts.length ? [want.pull(h, 'nomic-embed-text')] : []),
    want.python(h, ['latent']),
  ]
  return { steps, sets: h.imageSets.map((s) => s.folder).filter((f) => f !== collection && !f.startsWith('classic-cv')), collection, own, offline }
}

/** The endometriosis case study's seven research folders: worked examples, each a question, with Claude's decisions and readings in them. */
export const ENDOMETRIOSIS_EXAMPLES = ['q1-diagnosis', 'q2-funding', 'q3-symptoms', 'q4-accounts', 'q5-access-endometriosis', 'q6-access-women-men', 'q7-funding-endometriosis']
const ENDOMETRIOSIS: ResearchPreset = {
  topic: 'endometriosis: how it is diagnosed, who gets care, who funds the research, and how people tell it',
  // the ESHRE guideline, a study of the delay to diagnosis, and interviews with people who live with it
  seeds: ['10.1093/hropen/hoac009', '10.1093/humrep/dei135', '10.1186/s12905-025-03869-y'],
  folder: 'endometriosis-across',
}

/**
 * The endometriosis case study as a route: bring in its seven worked
 * examples, read and check them (a person's readings against papers
 * validate), then search the one topic across every source at once (papers,
 * patents, archives, newspapers, media art, net art, people's own accounts),
 * so the same idea is found in science, art, culture and experience.
 */
function endometriosisRoute(h: Have, c: ResearchChoices): ResearchFacts {
  const have = ENDOMETRIOSIS_EXAMPLES.filter((q) => h.research.some((r) => r.folder === q))
  const example = h.research.find((r) => r.folder === (ENDOMETRIOSIS_EXAMPLES.includes(c.folder) ? c.folder : 'q4-accounts'))
  const ex = example?.folder ?? 'q4-accounts'
  const intro: Step[] = [
    {
      name: say('projects.endometriosis.bring'),
      tab: 'share',
      node: 'papers',
      commands: ENDOMETRIOSIS_EXAMPLES.filter((q) => !have.includes(q)).map((q) => joinWords(['unzip', `research-${q}.zip`])),
      done: have.length === ENDOMETRIOSIS_EXAMPLES.length,
      result: say('projects.endometriosis.brought', { n: have.length, of: ENDOMETRIOSIS_EXAMPLES.length }),
      parts: [],
    },
    {
      name: say('projects.endometriosis.read'),
      tab: 'data',
      node: 'validate',
      commands: [joinWords(['papers', 'list', ex]), joinWords(['papers', 'confirm', ex, '<key>', '1', 'right']), joinWords(['papers', 'confirm', ex, '<key>', '2', 'wrong', '--reason', '<why>']), joinWords(['papers', 'validate', ex])],
      done: !!example?.validated,
      result: example?.validated?.read ? say('projects.research.mode.validatedRead', { read: example.validated.read, caught: example.validated.caught ?? 0, wrong: example.validated.wrong ?? 0, alarms: example.validated.falseAlarms ?? 0 }) : undefined,
      fill: { data: { pick: 'new' } },
      parts: ['data.papers', 'papers.pick', 'papers.list'],
    },
  ]
  // the search across every source: a folder of its own, unless one is chosen under "which research"
  const own = { ...c, folder: ENDOMETRIOSIS_EXAMPLES.includes(c.folder) ? '' : c.folder }
  const across = researchRoute(h, own, ENDOMETRIOSIS)
  return { ...across, steps: [...intro, ...across.steps] }
}

/** The example the sound style card comes with, as a zip: one song, its adapters and every example made with them. */
const EXAMPLE = 'aveu'

/**
 * The sound style's route. With your own recordings: bring in the songs, say what each is, train an
 * adapter, then a prompt of your own. With the example: listen, see how its adapters were trained, compare, then the prompt.
 */
function soundRoute(h: Have, c: SoundChoices): SoundFacts {
  const all = h.sounds.filter((s): s is SoundSet => s.kind === 'sounds')
  const own = all.filter((s) => s.own)
  const here = all.some((s) => s.folder === EXAMPLE)
  const known = c.in === 'new' || c.in === EXAMPLE || own.some((s) => s.folder === c.in)
  const chosen = known ? c.in : here ? EXAMPLE : (own[0]?.folder ?? 'new')
  const set = all.find((s) => s.folder === chosen)
  const made = h.sounds.find((s): s is MadeSounds => s.kind === 'sounds-made' && s.folder === `${chosen}-made`)
  const zip = `sounds-${EXAMPLE}.zip`
  const heard = (what: string) => !!set && c.heard.includes(what)
  const prompt: Step = { name: say('projects.sound.prompt'), tab: 'share', node: 'prompt', commands: [], done: !!made?.items.length, result: made?.items.length ? say('projects.sound.promptMade', { n: made.items.length }) : undefined, view: 'sound-prompt' }
  const songs = set?.songs ?? []
  const adapters = set?.models.filter((m) => m.adapter).length ?? 0
  const steps: Step[] =
    chosen !== EXAMPLE
      ? [
          { name: say('projects.sound.own.stepSongs'), tab: 'share', node: 'recordings', commands: [], done: songs.length > 0, result: songs.length ? say('projects.sound.own.songsHere', { n: songs.length }) : undefined, view: 'sound-songs' },
          { name: say('projects.sound.own.stepWords'), tab: 'share', node: 'clips', commands: [], done: songs.length > 0 && songs.every((s) => s.words), view: 'sound-words' },
          { name: say('projects.sound.own.stepTrain'), tab: 'share', node: 'adapter', commands: [], done: adapters > 0, result: adapters ? say('projects.sound.own.adaptersHere', { n: adapters }) : undefined, view: 'sound-train' },
          prompt,
        ]
      : [
          set
            ? { name: say('projects.sound.listen'), tab: 'share', node: 'recordings', commands: [], done: heard('originals'), view: 'sound-originals' }
            : { name: say('projects.sound.bring'), tab: 'share', node: 'recordings', commands: [joinWords(['unzip', zip])], done: false, view: 'sound-originals' },
          { name: say('projects.sound.training'), tab: 'share', node: 'adapter', commands: [], done: heard('parts'), view: 'sound-training' },
          { name: say('projects.sound.compare'), tab: 'share', node: 'compare', commands: [], done: heard('compare'), view: 'sound-compare' },
          prompt,
        ]
  const sets = [{ id: EXAMPLE, name: say('projects.sound.own.example') }, ...own.map((s) => ({ id: s.folder, name: s.title })), { id: 'new', name: say('projects.sound.own.new') }]
  return { steps, set, made, sizes: h.soundSizes, training: h.soundTraining, zip, sets, chosen, own: chosen !== EXAMPLE }
}

function projects(h: Have, choice: GestureChoices, voice: VoiceChoices, research: ResearchChoices, latentC: LatentChoices, dream: DreamChoices, mawazo: MawazoChoices, endo: ResearchChoices, soundC: SoundChoices): Project[] {
  const mawazoFacts = mawazoRoute(h, mawazo)
  const soundFacts = soundRoute(h, soundC)
  const endometriosisFacts = endometriosisRoute(h, endo)
  const dreamFacts = dreamRoute(h, dream)
  const trainedFacts = trainedRoute(h, dream)
  // ask a table: table → question set → adapter → model → check → package, following the chain as far as it goes
  const tables = h.raw.filter((r) => r.columns?.length)
  const askSets = h.data.filter((d) => d.ask)
  const askAdapters = h.adapters.filter((a) => askSets.some((d) => d.folder === a.data))
  const askModels = h.models.filter((m) => askAdapters.some((a) => a.folder === m.adapter))
  const table = last(tables)?.folder ?? '<table>'
  const set = last(askSets)?.folder ?? (tables.length ? `${table}-ask` : '<table>-ask')
  const adapter = last(askAdapters)?.folder ?? `${set}-360m`
  const model = last(askModels)?.model ?? adapter
  const checkSet = askAdapters.find((a) => a.folder === askModels.find((m) => m.model === model)?.adapter)?.data ?? set

  // a character's voice: a Modelfile variant, or their writing → rows → adapter → model
  const variants = h.models.filter((m) => !m.adapter)
  const writing = h.raw.filter((r) => !r.columns?.length)
  const fromWriting = h.data.filter((d) => d.inputs?.some((i) => writing.some((w) => i === `workspace/raw/${w.folder}`)))
  const voiceAdapters = h.adapters.filter((a) => fromWriting.some((d) => d.folder === a.data))
  const book = last(writing)?.folder ?? '<name>'
  const rows = last(fromWriting)?.folder ?? `${book}-qa`
  const voiceAdapter = last(voiceAdapters)?.folder ?? `${rows}-360m`
  const voiceKept = fromWriting.find((d) => d.folder === rows)
  const voiceCount = voiceKept ? kept(voiceKept) : { kept: 0, unreviewed: 0 }

  // gesture: tracker → set → examples → trained → sent
  const gestures = h.gestures
  const recorded = gestures.filter((g) => Object.values(g.counts ?? {}).filter((n) => n >= 5).length >= 2)
  const trained = gestures.filter((g) => g.trained)
  // the set chosen on the gesture tab: steps 2 to 5 are about it; none while a new set is being made
  const gnow = gestures.find((g) => g.folder === choice.set)
  // the name the commands use: the chosen set, else the furthest along
  const gset = gnow?.folder ?? last(trained)?.folder ?? last(recorded)?.folder ?? last(gestures)?.folder ?? 'my-hands'
  const gcounts = Object.entries(gnow?.counts ?? {})
  // what it follows: the set's tracker once it is made; before, the choice for a new set
  const gtracker: Tracker = gnow ? trackerOf(gnow.tracker ?? 'hands') : choice.tracker

  // cut-out: the tool, a set of photos, a cut-out
  const cutouts = h.outputs.filter((o) => o.items?.some((i) => i.tool === 'cutout'))

  // research bot: search → screen → reading list → judge set → judge → model → package
  const topics = h.research
  const screened = topics.filter((t) => t.files.includes('screen.json'))
  const listed = topics.filter((t) => t.files.includes('reading-list.md'))
  // the keep/skip set Train takes; its -prefs twin is for Prefer
  const judgeSets = h.data.filter((d) => d.research && d.format === 'chat')
  const judges = h.adapters.filter((a) => judgeSets.some((d) => d.folder === a.data))
  const judgeModels = h.models.filter((m) => judges.some((a) => a.folder === m.adapter))
  const topic = last(topics)?.folder ?? '<name>'
  const judgeSet = last(judgeSets)?.folder ?? `${topic}-view`
  const judge = last(judges)?.folder ?? `${judgeSet}-360m`
  const judgeModel = last(judgeModels)?.model ?? judge

  // image moods: encoder → rated pictures → texts → split → labels.md → classifier → a gallery set → its moods → package
  const moodSets = h.data.filter((d) => d.format === 'picture' && (d.mood || h.described.includes(d.folder)))
  const moodSet = last(moodSets)?.folder ?? 'oasis-moods'
  const moodTexts = h.raw.filter((r) => !r.columns?.length && /gutenberg|wikipedia|txt/.test(String(r.source ?? '')))
  const texts = (last(moodSets.filter((d) => Array.isArray(d.texts)))?.texts as string[] | undefined) ?? (moodTexts.length ? moodTexts.map((r) => `raw/${r.folder}`) : ['raw/goethe-colours', 'raw/colour-psychology'])
  const clfs = h.classifiers.filter((c) => moodSets.some((d) => d.folder === c.data))
  const clf = last(clfs)
  const clfName = clf?.folder ?? `${moodSet}-siglip`
  // a set to sort: one that isn't the training pictures, the newest
  const gallerySet = last(h.imageSets.filter((s) => !s.folder.startsWith('classic-cv')))?.folder
  const sorted = h.outputs.filter((o) => o.items?.some((i) => i.tool === 'mood'))
  const lastSorted = last(sorted)
  const pcm = (x: number) => Math.round(x * 100)

  // latent image: model → screenshots → crop them → texts (framing) → make → train the decoder → measure the pictures against it
  const latentTexts = h.raw.filter((r) => !r.columns?.length && /gutenberg|wikipedia|txt/.test(String(r.source ?? '')))
  const latent = last(h.latents)
  const ownSets = h.imageSets.filter((s) => !s.folder.startsWith('classic-cv'))
  const cropped = ownSets.filter((s) => s.crop)
  // the screenshots: the newest uploaded set not cropped yet, else the last one cropped
  const uploaded = ownSets.filter((s) => String(s.command ?? '').startsWith('uploaded'))
  const shots = last(uploaded.filter((s) => !cropped.some((c) => c.crop?.from === s.folder)))?.folder ?? last(cropped)?.crop?.from ?? 'screenshots'
  const collection = latent?.set ?? last(cropped)?.folder ?? `${shots}-pictures`
  const latentName = latent?.folder ?? collection
  const measureSet = collection
  const measured = last(h.outputs.filter((o) => o.items?.some((i) => i.tool === 'latent')))
  const holds = (ok: boolean) => (ok ? say('projects.latent.stable') : say('projects.latent.unstable'))


  return [
    {
      id: 'dream',
      title: say('projects.dream.title'),
      does: say('projects.dream.does'),
      get: say('projects.dream.get'),
      limits: say('projects.dream.limits'),
      steps: dreamFacts.steps,
      dream: dreamFacts,
    },
    {
      id: 'dream-trained',
      title: say('projects.dreamTrained.title'),
      does: say('projects.dreamTrained.does'),
      get: say('projects.dreamTrained.get'),
      limits: say('projects.dreamTrained.limits'),
      steps: trainedFacts.steps,
      dream: trainedFacts,
    },
    {
      id: 'latent',
      title: say('projects.latent.title'),
      does: say('projects.latent.does'),
      get: say('projects.latent.get'),
      limits: say('projects.latent.limits'),
      steps: [
        { name: say('projects.latent.model'), tab: 'models', commands: ['model get kandinsky'], done: h.tools.includes('kandinsky') },
        { name: say('projects.latent.screenshots'), tab: 'segmentation', commands: [], done: uploaded.length > 0 },
        { name: say('projects.latent.pictures'), tab: 'segmentation', commands: [joinWords(['look', 'museum', 'Utagawa Hiroshige', 'hiroshige', '--limit', '100'])], done: ownSets.some((s) => s.folder === 'hiroshige'), or: true },
        {
          name: say('projects.latent.crop'),
          tab: 'segmentation',
          commands: [joinWords(['latent', 'crop', `images/${shots}`, `${shots}-pictures`])],
          done: cropped.length > 0,
          result: last(cropped)?.about,
        },
        {
          name: say('projects.latent.texts'),
          tab: 'data',
          commands: [
            joinWords(['data', 'raw', 'wikipedia', 'The_Work_of_Art_in_the_Age_of_Mechanical_Reproduction', 'benjamin-work-of-art']),
            joinWords(['data', 'raw', 'wikipedia', 'Camera_Lucida_(book)', 'barthes-camera-lucida']),
            joinWords(['data', 'raw', 'wikipedia', 'Simulacra_and_Simulation', 'baudrillard-simulacra']),
            joinWords(['data', 'raw', 'wikipedia', 'Mirror_stage', 'lacan-mirror-stage']),
            joinWords(['data', 'raw', 'gutenberg', '11751', 'holmes-stereograph']),
            joinWords(['data', 'raw', 'gutenberg', '1735', 'plato-sophist']),
          ],
          done: latentTexts.length > 0,
        },
        {
          name: say('projects.latent.make'),
          tab: 'segmentation',
          commands: [joinWords(['latent', 'make', latentName, `images/${collection}`])],
          done: h.latents.length > 0,
          result: latent?.check
            ? say('projects.latent.checked', { n: latent.check.pictures, centre: latent.check.centreAcrossHalves.toFixed(3), centreSays: holds(latent.check.centreStable), axis: latent.check.axis1AcrossHalves.toFixed(2), axisSays: holds(latent.check.axesStable) })
            : undefined,
          link: latent ? { path: `latents/${latent.folder}/latent.png`, label: say('projects.latent.see') } : undefined,
        },
        {
          name: say('projects.latent.train'),
          tab: 'train',
          commands: [joinWords(['latent', 'train', latentName])],
          done: h.latents.some((l) => !!l.trained),
          result: latent?.trained ? say('projects.latent.trainedIn', { steps: latent.trained.steps, minutes: latent.trained.minutes }) : undefined,
        },
        {
          name: say('projects.latent.measure'),
          tab: 'segmentation',
          commands: [joinWords(['latent', 'gallery', latentName, `images/${measureSet}`])],
          done: !!measured,
          link: measured ? { path: `outputs/${measured.folder}/gallery.html`, label: say('projects.latent.open') } : undefined,
        },
      ],
      latent: latentRoute(h, latentC),
    },
    {
      id: 'mood',
      title: say('projects.mood.title'),
      does: say('projects.mood.does'),
      get: say('projects.mood.get'),
      limits: say('projects.mood.limits'),
      steps: [
        { name: say('projects.mood.encoder'), tab: 'models', commands: ['model get siglip'], done: h.tools.includes('siglip') },
        { name: say('projects.mood.pictures'), tab: 'data', commands: [joinWords(['data', 'import', 'oasis', moodSet])], done: moodSets.length > 0 },
        {
          name: say('projects.mood.texts'),
          tab: 'data',
          commands: [joinWords(['data', 'raw', 'gutenberg', '50572', 'goethe-colours']), joinWords(['data', 'raw', 'wikipedia', 'Color_psychology', 'colour-psychology'])],
          done: moodTexts.length > 0,
        },
        { name: say('projects.mood.split'), tab: 'data', commands: [joinWords(['data', 'split', moodSet, '--valid', '0.2']), joinWords(['data', 'validate', moodSet])], done: moodSets.some((d) => d.split) },
        { name: say('projects.mood.describe'), tab: 'data', commands: [joinWords(['mood', 'describe', moodSet, '--texts', ...texts]), joinWords(['cat', `data/${moodSet}/labels.md`])], done: moodSets.some((d) => h.described.includes(d.folder)) },
        {
          name: say('projects.mood.train'),
          tab: 'train',
          commands: [joinWords(['mood', 'train', clfName, '--data', moodSet])],
          done: clfs.length > 0,
          result: clf?.check
            ? say('projects.mood.checked', { n: clf.check.setAside, right: pcm(clf.check.accuracy), f1: clf.check.macroF1.toFixed(2), texts: pcm(clf.check.textsAlone), labels: pcm(clf.check.labelsAlone), common: clf.check.commonestLabel, commonest: pcm(clf.check.commonest) })
            : undefined,
        },
        { name: say('projects.mood.gallery'), tab: 'segmentation', commands: [joinWords(['look', 'museum', 'landscape', 'aic-landscapes', '--limit', '40'])], done: !!gallerySet },
        {
          name: say('projects.mood.sort'),
          tab: 'segmentation',
          commands: [joinWords(['mood', 'gallery', clfName, `images/${gallerySet ?? 'aic-landscapes'}`])],
          done: sorted.length > 0,
          link: lastSorted ? { path: `outputs/${lastSorted.folder}/gallery.html`, label: say('projects.mood.open') } : undefined,
        },
        { name: say('projects.mood.package'), tab: 'share', commands: [joinWords(['package', clfName]), joinWords(['zip', `packages/${clfName}`])], done: clfs.some((c) => h.packages.includes(c.folder)) },
      ],
    },
    {
      id: 'ask',
      title: say('projects.ask.title'),
      does: say('projects.ask.does'),
      get: say('projects.ask.get'),
      steps: [
        { name: say('projects.ask.table'), tab: 'data', commands: [joinWords(['data', 'raw', 'csv', '<address>', table, '--license', '<license>'])], done: tables.length > 0 },
        {
          name: say('projects.ask.set'),
          tab: 'data',
          commands: [joinWords(['data', 'profile', `raw/${table}`]), joinWords(['data', 'questions', `raw/${table}`, set, '--rows', '1000']), joinWords(['data', 'split', set, '--valid', '0.15']), joinWords(['data', 'validate', set])],
          done: askSets.length > 0,
        },
        { name: say('projects.ask.train'), tab: 'train', commands: [joinWords(['train', adapter, '--data', set])], done: askAdapters.length > 0 },
        { name: say('projects.ask.export'), tab: 'adapters', commands: [joinWords(['export', adapter])], done: askModels.length > 0 },
        { name: say('projects.ask.check'), tab: 'chat', commands: [joinWords(['ask', 'check', model, checkSet])], done: askModels.some((m) => [...h.checks].some((c) => c.endsWith(`/${m.model.replace(/[^\w.-]/g, '_')}`))) },
        { name: say('projects.ask.package'), tab: 'share', commands: [joinWords(['package', model]), joinWords(['zip', `packages/${model}`])], done: askModels.some((m) => h.packages.includes(m.model)) },
      ],
    },
    {
      id: 'gesture',
      title: say('projects.gesture.title'),
      does: say('projects.gesture.does'),
      get: say('projects.gesture.get'),
      steps: [
        { name: say('projects.gesture.tracker'), tab: 'gesture', commands: [`model get ${gtracker}`], done: h.tools.includes(gtracker) },
        { name: say('projects.gesture.set'), tab: 'gesture', commands: [joinWords(['gesture', 'new', gset, '--tracker', gtracker])], done: !!gnow },
        {
          name: say('projects.gesture.record'),
          tab: 'gesture',
          commands: [],
          done: !!gnow && recorded.includes(gnow),
          result: say('projects.gesture.check', { counts: gcounts.length ? gcounts.map(([k, n]) => `${k} ${n}`).join(' · ') : say('projects.gesture.none') }),
        },
        { name: say('projects.gesture.train'), tab: 'gesture', commands: [joinWords(['gesture', 'train', gset])], done: !!gnow?.trained },
        { name: say('projects.gesture.send'), tab: 'gesture', commands: [joinWords(['gesture', 'send', gset, '--port', '9000'])], done: !!gnow?.sent },
      ],
      gesture: {
        set: gnow?.folder ?? '',
        made: !!gnow,
        tracker: gtracker,
        example: !!gnow && h.exampleGestures.some((x) => x.folder === gset),
        exampleSets: h.exampleGestures.map((x) => ({ folder: x.folder, tracker: trackerOf(x.tracker ?? 'hands') })),
        counts: gnow?.counts ?? {},
        trained: gnow?.trained,
        sent: !!gnow?.sent,
      },
    },
    {
      id: 'cutout',
      title: say('projects.cutout.title'),
      does: say('projects.cutout.does'),
      get: say('projects.cutout.get'),
      steps: [
        { name: say('projects.cutout.tool'), tab: 'segmentation', commands: ['model get cutout'], done: h.tools.includes('cutout') },
        { name: say('projects.cutout.photos'), tab: 'segmentation', commands: ['look example classic-cv'], done: h.images.length > 0 },
        { name: say('projects.cutout.cut'), tab: 'segmentation', commands: [joinWords(['look', 'cutout', h.photo ?? 'images/classic-cv/<photo>'])], done: cutouts.length > 0 },
      ],
    },
    {
      id: 'voice',
      title: say('projects.voice.title'),
      does: say('projects.voice.does'),
      get: say('projects.voice.get'),
      steps: [
        { name: say('projects.voice.modelfile'), tab: 'modelfile', commands: [joinWords(['ollama', 'create', '<name>', '-f', 'workspace/modelfiles/<name>.Modelfile'])], done: variants.length > 0 },
        { name: say('projects.voice.writing'), tab: 'data', commands: [joinWords(['data', 'raw', 'gutenberg', '<book number>', book])], done: writing.length > 0, or: true },
        {
          name: say('projects.voice.rows'),
          tab: 'data',
          commands: [joinWords(['data', 'draft', rows, '--from', `raw/${book}`, '--count', '150', '--model', 'qwen3:4b'])],
          done: voiceCount.kept >= KEEP.voice,
          result: voiceKept && say('projects.step.kept', { kept: voiceCount.kept, target: KEEP.voice, unreviewed: voiceCount.unreviewed }),
        },
        { name: say('projects.voice.train'), tab: 'train', commands: [joinWords(['train', voiceAdapter, '--data', rows, '--base', SMALL])], done: voiceAdapters.length > 0 },
        { name: say('projects.voice.export'), tab: 'adapters', commands: [joinWords(['export', voiceAdapter])], done: h.models.some((m) => voiceAdapters.some((a) => a.folder === m.adapter)) },
      ],
      voice: voiceRoute(h, voice),
    },
    {
      id: 'sound',
      title: say('projects.sound.title'),
      does: say('projects.sound.does'),
      get: say('projects.sound.get'),
      limits: say('projects.sound.limits'),
      steps: soundFacts.steps,
      sound: soundFacts,
    },
    {
      id: 'mawazo',
      title: say('projects.mawazo.title'),
      does: say('projects.mawazo.does'),
      get: say('projects.mawazo.get'),
      limits: say('projects.mawazo.limits'),
      steps: mawazoFacts.steps,
      mawazo: mawazoFacts,
    },
    {
      id: 'research',
      title: say('projects.research.title'),
      does: say('projects.research.does'),
      get: say('projects.research.get'),
      limits: say('projects.research.limits'),
      steps: [
        { name: say('projects.research.search'), tab: 'data', commands: [joinWords(['papers', 'search', topic, '--topic', '<topic>', '--seed', '<doi>', '--seed', '<doi>'])], done: topics.length > 0 },
        { name: say('projects.research.screen'), tab: 'data', commands: [joinWords(['papers', 'screen', topic])], done: screened.length > 0 },
        { name: say('projects.research.list'), tab: 'data', commands: [joinWords(['papers', 'summarise', topic]), joinWords(['papers', 'list', topic])], done: listed.length > 0 },
        { name: say('projects.research.judge'), tab: 'data', commands: [joinWords(['papers', 'judge', topic, judgeSet]), joinWords(['data', 'split', judgeSet, '--valid', '0.2'])], done: judgeSets.length > 0 },
        { name: say('projects.research.trainJudge'), tab: 'train', commands: [joinWords(['train', judge, '--data', judgeSet, '--base', SMALL])], done: judges.length > 0 },
        { name: say('projects.research.export'), tab: 'adapters', commands: [joinWords(['export', judge])], done: judgeModels.length > 0 },
        { name: say('projects.research.package'), tab: 'share', commands: [joinWords(['package', judgeModel]), joinWords(['zip', `packages/${judgeModel}`])], done: judgeModels.some((m) => h.packages.includes(m.model)) },
      ],
      research: researchRoute(h, research),
    },
    {
      id: 'endometriosis',
      title: say('projects.endometriosis.title'),
      does: say('projects.endometriosis.does'),
      get: say('projects.endometriosis.get'),
      limits: say('projects.endometriosis.limits'),
      steps: endometriosisFacts.steps,
      research: endometriosisFacts,
    },
  ]
}

/** What a step's state is called on the page. */
const STATE_WORDS = { done: () => say('projects.step.done'), todo: () => say('projects.step.todo'), soon: () => say('projects.step.soon') }

/**
 * Projects: finished work made by putting the tabs together. Each card is a
 * project, its steps in order; a step opens its tab, shows its command (run it
 * from here, exactly as the tab would), and is done when the workspace has what
 * it makes. A step not built yet is marked soon.
 */
/** The projects, read from the workspace and read again whenever it changes: for the tab, and for the guide bar. */
export function useProjects(): Project[] | null {
  const [have, setHave] = useState<Omit<Have, 'extras' | 'bases'> | null>(null)
  const choice = useGestureChoices()
  const voice = useVoiceChoices()
  const research = useResearchChoices('research')
  const endo = useResearchChoices('endometriosis')
  const latentC = useLatentChoices()
  const dream = useDreamChoices()
  const mawazo = useMawazoChoices()
  const soundC = useSoundChoices()
  const { status } = useHelperState()
  const load = useCallback(() => void readHave().then(setHave), [])
  useEffect(load, [load])
  useHelperEvent(
    'workspace.changed',
    useCallback((e) => (e.path.endsWith('manifest.json') || /^research\/[^/]+\/(screen\.json|reading-list\.md|validate\.json)$/.test(e.path) || e.path.startsWith('chat/') || e.path.startsWith('modelfiles/') || e.path.startsWith('uploads/') || /^data\/[^/]+\/check-/.test(e.path) || e.path.endsWith('labels.md') || /^dreams\/[^/]+\/(choice|latest|deck|guide)\.json$/.test(e.path) || e.kind === 'addDir' || e.kind === 'unlinkDir') && load(), [load]),
  )
  return have && projects({ ...have, extras: status?.extras ?? [], bases: status?.downloaded ?? [] }, choice, voice, research, latentC, dream, mawazo, endo, soundC)
}

/** The steps a project follows in project mode: its route, where its decisions draw one; else its card's steps. */
export const routeOf = (p: Project): Step[] => p.voice?.steps ?? p.research?.steps ?? p.latent?.steps ?? p.dream?.steps ?? p.mawazo?.steps ?? p.sound?.steps ?? p.steps

/** A step's number on its card, and how many steps its way has: a second way counts from its own first step. */
export function stepNumber(steps: Step[], i: number) {
  const start = Math.max(0, steps.slice(0, i + 1).findLastIndex((x) => x.or))
  const end = steps.findIndex((x, j) => j > i && x.or)
  return { n: i - start + 1, of: (end < 0 ? steps.length : end) - start }
}

export default function ProjectsPanel() {
  const list = useProjects()
  const guide = useGuide()
  const [busy, setBusy] = useState('')
  /** the projects without a walkthrough whose steps are open */
  const [shown, setShown] = useState<Set<string>>(new Set())

  const run = async (lines: string[]) => {
    setBusy(lines[0])
    for (const l of lines) if (!(await runCommand(l))) break
    setBusy('')
  }

  return (
    <section className="panel projects" aria-label={say('projects.label')}>
      <h2 className="panel__title label">{say('projects.title')}</h2>
      <p className="mf-next projects__intro">{rich('projects.intro')}</p>
      <div className="cards projects__cards">
        {list &&
          list.map((p) => {
            const built = SCHEMATICS.has(p.id)
            const open = !built && (shown.has(p.id) || guide?.project === p.id)
            const done = p.steps.filter((s) => s.done).length
            // a project with a walkthrough opens it, at its first step not done; the others open their steps here
            const follow = () => {
              const route = routeOf(p)
              const n = route.findIndex((s) => !s.done) + 1 || route.length
              startGuide(p.id, n, route[n - 1].tab, true)
            }
            const toggle = () =>
              setShown((was) => {
                const next = new Set(was)
                if (open) next.delete(p.id)
                else next.add(p.id)
                return next
              })
            return (
              <article key={p.id} id={`card-${p.id}`} className={`manifest project ${open ? 'is-open' : ''} ${guide?.project === p.id ? 'is-followed' : ''}`.replace(/\s+/g, ' ').trim()} aria-labelledby={`project-${p.id}`}>
                {/* the box: the whole of it is the button */}
                <button type="button" className="project__box" onClick={built ? follow : toggle} aria-expanded={built ? undefined : open} title={built ? say('projects.mode.about') : undefined}>
                  <span className="manifest__head">
                    <span className="manifest__name" id={`project-${p.id}`}>
                      {p.title}
                    </span>
                    {built && <span className="badge">{say('projects.card.walkthrough')}</span>}
                  </span>
                  <span className="model-about">{p.does}</span>
                  <span className="label label--muted">{say('projects.card.progress', { done, of: p.steps.length })}</span>
                  <span className={`label project__go ${built ? 'is-walkthrough' : ''}`.trim()}>{built ? say('projects.mode.start') : open ? say('projects.card.close') : say('projects.card.open')}</span>
                </button>
                {open && (
                  <>
                <dl className="project__about">
                  <dt className="label label--muted">{say('projects.card.get')}</dt>
                  <dd>{p.get}</dd>
                  {p.limits && (
                    <>
                      <dt className="label label--muted">{say('projects.card.limits')}</dt>
                      <dd>{p.limits}</dd>
                    </>
                  )}
                </dl>
                <ol className="project-steps" aria-label={say('projects.card.steps')}>
                  {p.steps.map((s, i) => {
                    const state = s.soon ? 'soon' : s.done ? 'done' : 'todo'
                    const { n } = stepNumber(p.steps, i)
                    const followed = guide?.project === p.id && guide.step === i + 1
                    return (
                      <li key={s.name} className={`project-step is-${state} ${s.or ? 'is-or' : ''} ${followed ? 'is-followed' : ''}`.trim()}>
                        <span className="project-step__state label">
                          {s.or && `${say('projects.step.or')} `}
                          {n} · {STATE_WORDS[state]()}
                        </span>
                        <span className="project-step__body">
                          <span className="project-step__name">{s.name}</span>
                          <a
                            href={guideHref(p.id, i + 1, s.tab)}
                            className="text-link project-step__tab"
                            onClick={(e) => {
                              e.preventDefault()
                              startGuide(p.id, i + 1, s.tab)
                            }}
                          >
                            {say('projects.step.open', { tab: TAB_NAME[s.tab] })}
                          </a>
                          {!s.soon && s.commands.length === 0 && <span className="label label--muted">{say('projects.step.inPage', { tab: TAB_NAME[s.tab] })}</span>}
                          {!s.soon &&
                            s.commands.map((c) => (
                              <CommandPreview key={c} command={c} onRun={() => void run([c])} disabled={c.includes('<')} running={busy === c} label={say('projects.step.run')} />
                            ))}
                          {s.result && <span className="label label--muted project-step__result">{s.result}</span>}
                          {s.link && (
                            <a className="text-link project-step__result" href={s.link.path.startsWith('#') ? s.link.path : `/api/workspace/file?path=${encodeURIComponent(s.link.path)}`} target="_blank" rel="noreferrer">
                              {s.link.label}
                            </a>
                          )}
                        </span>
                      </li>
                    )
                  })}
                </ol>
                  </>
                )}
              </article>
            )
          })}
      </div>
    </section>
  )
}
