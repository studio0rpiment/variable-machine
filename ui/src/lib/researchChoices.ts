import { useSyncExternalStore } from 'react'

/**
 * The decisions of the research bot, followed as a project: each changes the
 * route through Variable Machine or what the student ends up with. Kept in
 * this browser (localStorage), so a reload keeps the route; what each decision
 * made is in the workspace (workspace/research/<folder>, and the sets and
 * models made from it).
 */

/** What you take away: a reading list, or a point of view (a small model trained on your decisions). */
export type Take = 'list' | 'view'
/** How a point of view is trained: from all your decisions (Train), or only from where you overrode the screener (Prefer). */
export type TrainFrom = 'all' | 'overrides'
/** Where it searches; every one is built. JSTOR is found through Crossref (its own search refuses scripts, so the reading list links to it). Media art, ArtBase and Europeana are the creative arts: Matters in Media Art, Rhizome's ArtBase, and the media art archives in Europeana (with the researcher's own key). Accounts are people's own accounts of illness and care (HEXI, Care Opinion and others): searched by the researcher, from links at the end of the reading list. */
export type Source = 'scholarship' | 'jstor' | 'feeds' | 'patents' | 'archives' | 'newspapers' | 'mediaArt' | 'artbase' | 'europeana' | 'accounts'
export const SOURCES: Source[] = ['scholarship', 'jstor', 'patents', 'archives', 'newspapers', 'mediaArt', 'artbase', 'europeana', 'accounts', 'feeds']
export const BUILT_SOURCES = new Set<Source>(['scholarship', 'jstor', 'feeds', 'patents', 'archives', 'newspapers', 'mediaArt', 'artbase', 'europeana', 'accounts'])
/** The flag on papers search for each source besides scholarship and feeds. */
export const SOURCE_FLAG: Partial<Record<Source, string[]>> = { jstor: ['--jstor'], archives: ['--archive'], newspapers: ['--newspapers'], mediaArt: ['--media-art'], artbase: ['--artbase'], europeana: ['--europeana'], accounts: ['--accounts'], patents: ['--patents', 'us'] }
/** The four fields every search is written for, always (not a choice: a topic is always looked for outside its own field); an item's field is its source's label. */
export type Field = 'humanities' | 'sciences' | 'technology' | 'arts'
export const FIELD_LIST: Field[] = ['humanities', 'sciences', 'technology', 'arts']
/** What your library brings: its proxy for links, keys you hold, your own PDFs. */
export type Library = 'proxy' | 'keys' | 'copies'
export const LIBRARY_LIST: Library[] = ['proxy', 'keys', 'copies']
/** The Ollama models a role can be played by. */
export const ROLE_MODELS = ['qwen3:4b', 'qwen3:1.7b']
/** The models that can rank (papers screen --embed). */
export const RANKERS = ['nomic-embed-text', 'mxbai-embed-large']

export interface ResearchChoices {
  take: Take
  trainFrom: TrainFrom
  /** the research folder followed (workspace/research/<folder>); empty until a search makes one */
  folder: string
  sources: Source[]
  writer: string
  screener: string
  summariser: string
  /** the ranker (papers screen --embed) */
  ranker: string
  /** how many of the closest items the screener reads (papers screen --top) */
  top: number
  /** a second screener on the same items, compared in papers check */
  second: boolean
  secondScreener: string
  summaries: boolean
  /** summaries from the full text (papers summarise --full-text), not the abstracts */
  fullText: boolean
  /** what your library brings */
  library: Library[]
  /** whose decisions a point of view learns: yours, or the class's, pooled (papers pool) */
  whose: 'mine' | 'class'
  /** the base a point of view is trained on */
  base: string
  /** where the point of view runs: here, or also in a folder of its own (package, with research.js) */
  folderOfItsOwn: boolean
}

const KEY = 'variable-machine.research'
const DEFAULTS: ResearchChoices = {
  take: 'list',
  trainFrom: 'all',
  folder: '',
  sources: ['scholarship'],
  writer: 'qwen3:4b',
  screener: 'qwen3:4b',
  summariser: 'qwen3:4b',
  ranker: 'nomic-embed-text',
  top: 40,
  second: false,
  secondScreener: 'qwen3:1.7b',
  summaries: false,
  fullText: false,
  library: [],
  whose: 'mine',
  base: 'HuggingFaceTB/SmolLM2-360M-Instruct',
  folderOfItsOwn: false,
}

/**
 * Two cards follow the research bot, each with its own choices: the research
 * bot itself, and the endometriosis case study, which starts with every source
 * that needs no key (every search covers all four fields), so one topic is searched across science,
 * art, culture and experience at once.
 */
export type ResearchStore = 'research' | 'endometriosis'
const KEYS: Record<ResearchStore, string> = { research: KEY, endometriosis: `${KEY}.endometriosis` }
const START: Record<ResearchStore, ResearchChoices> = {
  research: DEFAULTS,
  endometriosis: { ...DEFAULTS, sources: ['scholarship', 'jstor', 'patents', 'archives', 'newspapers', 'mediaArt', 'artbase', 'accounts'], summaries: true },
}
const load = (s: ResearchStore): ResearchChoices => {
  try {
    return { ...START[s], ...JSON.parse(localStorage.getItem(KEYS[s]) ?? '{}') }
  } catch {
    // blocked storage: the defaults, for this visit
    return START[s]
  }
}
const stores: Record<ResearchStore, ResearchChoices> = { research: load('research'), endometriosis: load('endometriosis') }
/** The card whose choices a decision changes: the one open. */
let current: ResearchStore = 'research'
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l))

/** The card open now; its page calls this before it reads its choices. */
export function useResearchStore(s: ResearchStore) {
  current = s
}
export const storeOf = (projectId: string): ResearchStore => (projectId === 'endometriosis' ? 'endometriosis' : 'research')

export const useResearchChoices = (which?: ResearchStore) => useSyncExternalStore(subscribe, () => stores[which ?? current])
/** The choices as they are now, outside React. */
export const researchChoices = () => stores[current]

export function chooseResearch<K extends keyof ResearchChoices>(k: K, v: ResearchChoices[K]) {
  const choices = stores[current]
  if (choices[k] === v) return
  stores[current] = { ...choices, [k]: v }
  try {
    localStorage.setItem(KEYS[current], JSON.stringify(stores[current]))
  } catch {
    // not remembered; still applies now
  }
  listeners.forEach((l) => l())
}

/** Add a part of your library, or take it away; none is allowed. */
export function toggleIn<K extends 'library'>(k: K, v: ResearchChoices[K][number]) {
  const list = stores[current][k] as string[]
  chooseResearch(k, (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]) as ResearchChoices[K])
}

/** Add a source to the ones searched, or take it away; one stays. */
export function toggleSource(s: Source) {
  const { sources } = stores[current]
  const has = sources.includes(s)
  if (has && sources.length === 1) return
  chooseResearch('sources', has ? sources.filter((x) => x !== s) : [...sources, s])
}
