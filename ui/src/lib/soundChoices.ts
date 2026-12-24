import { useSyncExternalStore } from 'react'

/**
 * What a student chose on the sound style card: the comparison open, and the
 * settings for a prompt of their own. Kept in this browser (localStorage); the
 * sounds themselves are in the workspace.
 */
export interface SoundChoices {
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
  /** which steps' sounds have been played: originals, parts, compare */
  heard: string[]
}

const KEY = 'variable-machine.sound'
const DEFAULTS: SoundChoices = { group: '', keep: true, prompt: '', with: '', strength: 0.5, seed: '', seconds: 30, compare: true, heard: [] }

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
  if (choices[k] === v) return
  choices = { ...choices, [k]: v }
  try {
    localStorage.setItem(KEY, JSON.stringify(choices))
  } catch {
    // not remembered; still applies now
  }
  listeners.forEach((l) => l())
}

export const heardSound = (what: string) => !choices.heard.includes(what) && chooseSound('heard', [...choices.heard, what])
