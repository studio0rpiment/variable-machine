import { useSyncExternalStore } from 'react'

/**
 * What a student chose on the sound style card: the comparison open, and the
 * settings for a prompt of their own. Kept in this browser (localStorage); the
 * sounds themselves are in the workspace.
 */
export interface SoundChoices {
  /** the recordings the page is about: a set in workspace/sounds, or `new`; empty: the example if it is here, or else your own */
  in: string
  /** songs of your own set left out of the next training, by id */
  songs: string[]
  /** the model to train on, and for how many steps */
  size: 'small' | 'medium'
  trainSteps: number
  /** the comparison open, by id; empty: the first */
  group: string
  /** a clip chosen while another plays carries on from the same moment */
  keep: boolean
  prompt: string
  /** the adapter, by id; empty: the set's last one */
  with: string
  strength: number
  seed: string
  seconds: number
  compare: boolean
  steps: number
  guidance: number
  projection: number
  noise: number
  without: string
  /** the steps the adapter is added in; to 0: the last */
  stepsFrom: number
  stepsTo: number
  /** a second adapter, by id, and its strength */
  mix: string
  mixStrength: number
  /** a recording to start from, by its path in the workspace, and where in it */
  source: string
  sourceAt: number
  /** remake only a part of it, between two times */
  part: boolean
  partFrom: number
  partTo: number
  /** which steps' sounds have been played: originals, parts, compare */
  heard: string[]
}

const KEY = 'variable-machine.sound'
/** Every setting past the first few, as the model has it when nothing is changed. */
export const PLAIN = { steps: 8, guidance: 1, projection: 1, noise: 1, without: '', stepsFrom: 1, stepsTo: 0, mix: '', mixStrength: 0.5, source: '', sourceAt: 0, part: false, partFrom: 5, partTo: 10 }
const DEFAULTS: SoundChoices = { in: '', songs: [], size: 'small', trainSteps: 1000, group: '', keep: true, prompt: '', with: '', strength: 0.5, seed: '', seconds: 30, compare: true, heard: [], ...PLAIN }

let choices: SoundChoices = DEFAULTS
try {
  choices = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
} catch {
  // blocked storage: the defaults, for this visit
}
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l))

export const useSoundChoices = () => useSyncExternalStore(subscribe, () => choices)

export function chooseSound<K extends keyof SoundChoices>(k: K, v: SoundChoices[K]) {
  if (choices[k] !== v) chooseSounds({ [k]: v } as Partial<SoundChoices>)
}

/** Several at once. */
export function chooseSounds(more: Partial<SoundChoices>) {
  choices = { ...choices, ...more }
  try {
    localStorage.setItem(KEY, JSON.stringify(choices))
  } catch {
    // not remembered; still applies now
  }
  listeners.forEach((l) => l())
}

export const heardSound = (what: string) => !choices.heard.includes(what) && chooseSound('heard', [...choices.heard, what])
