import { useSyncExternalStore } from 'react'

/**
 * One player for a whole page of clips: playing one stops the other. A clip
 * chosen while another of its group plays can carry on from the same moment,
 * so two versions are compared without finding the place again. Each file is
 * read whole before it plays, since the helper serves whole files and a
 * browser can only move about in one it has.
 */
interface Now {
  src: string
  group: string
  playing: boolean
  at: number
  length: number
  failed: string
}
let now: Now = { src: '', group: '', playing: false, at: 0, length: NaN, failed: '' }
const listeners = new Set<() => void>()
const set = (n: Partial<Now>) => {
  now = { ...now, ...n }
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => (listeners.add(l), () => listeners.delete(l))
export const useNowPlaying = () => useSyncExternalStore(subscribe, () => now)

let audio: HTMLAudioElement | null = null
function player() {
  if (audio) return audio
  audio = new Audio()
  audio.addEventListener('play', () => set({ playing: true }))
  audio.addEventListener('pause', () => set({ playing: false }))
  audio.addEventListener('ended', () => set({ playing: false, at: 0 }))
  audio.addEventListener('timeupdate', () => set({ at: audio!.currentTime }))
  audio.addEventListener('loadedmetadata', () => set({ length: audio!.duration }))
  return audio
}

/** The last few files read, as object URLs: enough to go back and forth between the clips of one comparison. */
const KEPT = 40
const files = new Map<string, string>()
async function read(path: string) {
  const had = files.get(path)
  if (had) return had
  const res = await fetch(`/api/workspace/file?path=${encodeURIComponent(path)}`)
  if (!res.ok) throw new Error(String(res.status))
  const url = URL.createObjectURL(await res.blob())
  files.set(path, url)
  if (files.size > KEPT) {
    const [oldest, old] = [...files].find(([p]) => p !== now.src && p !== path)!
    URL.revokeObjectURL(old)
    files.delete(oldest)
  }
  return url
}

/** Play a clip, or pause it if it is the one playing. `keep`: carry on from where the group's last clip was. */
export async function playSound(path: string, group: string, keep: boolean) {
  const a = player()
  if (now.src === path) {
    if (a.paused) void a.play()
    else a.pause()
    return
  }
  const from = keep && now.group === group ? a.currentTime : 0
  a.pause()
  set({ src: path, group, at: from, length: NaN, failed: '' })
  try {
    const url = await read(path)
    // another clip was chosen while this one was read
    if (now.src !== path) return
    a.src = url
    a.addEventListener('loadedmetadata', () => (a.currentTime = from < a.duration - 0.5 ? from : 0), { once: true })
    await a.play()
  } catch (e) {
    // choosing another clip interrupts this one's play(); only a real failure is shown
    if (now.src === path && (e as Error).name !== 'AbortError') set({ failed: path, playing: false })
  }
}

export const seekSound = (t: number) => {
  player().currentTime = t
  set({ at: t })
}

/** Leaving the page of clips stops them. */
export const stopSound = () => audio?.pause()
