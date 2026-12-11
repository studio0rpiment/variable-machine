import { useSyncExternalStore } from 'react'

/**
 * The decisions of Mawazo (Radhia Adam's project), followed as a project: each
 * changes the route through the tabs or what she hands in. Kept in this browser
 * (localStorage), so a reload keeps the route; what each decision made is in
 * the workspace.
 */
export type MawazoWay = 'steer' | 'train' | 'prefer'
export const MAWAZO_WAYS: MawazoWay[] = ['steer', 'train', 'prefer']

export interface MawazoChoices {
  /** how far the model changes: steered only, steered then trained, or trained then leaned toward better answers */
  way: MawazoWay
  /** the base trained on: a Hugging Face id */
  trainBase: string
  /** the second job: turning a direction picked into image-search terms */
  searchTerms: boolean
  /** the part of the rows set aside to test with */
  valid: '0.15' | '0.2'
  /** where the widget runs: a desktop app or a page on this computer, or a site on the web */
  runs: 'here' | 'web'
  /** what is handed in: the fused model (needs only Ollama) or the adapter (needs Variable Machine) */
  handIn: 'fused' | 'adapter'
  /** the model tried in the widget's test, once it answered */
  tried: string
  /** the model whose hand-in Modelfile was saved */
  handed: string
}

const KEY = 'variable-machine.mawazo'
const DEFAULTS: MawazoChoices = { way: 'train', trainBase: 'HuggingFaceTB/SmolLM2-360M-Instruct', searchTerms: true, valid: '0.15', runs: 'here', handIn: 'fused', tried: '', handed: '' }

let choices: MawazoChoices = DEFAULTS
try {
  choices = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
} catch {
  // blocked storage: the defaults, for this visit
}
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l))

export const useMawazoChoices = () => useSyncExternalStore(subscribe, () => choices)

export function chooseMawazo<K extends keyof MawazoChoices>(k: K, v: MawazoChoices[K]) {
  if (choices[k] === v) return
  choices = { ...choices, [k]: v }
  try {
    localStorage.setItem(KEY, JSON.stringify(choices))
  } catch {
    // not remembered; still applies now
  }
  listeners.forEach((l) => l())
}
