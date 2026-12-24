import { useEffect, useRef, useState } from 'react'
import { joinWords } from '@shared/quote'
import { Run, Stop } from '../icons'
import { runCommand } from '../lib/helper'
import { MAX_PX, mapWidth, stripZoom } from '../lib/mapWidth'
import { useRoutePage } from '../lib/routePage'
import { chooseSound, heardSound, useSoundChoices } from '../lib/soundChoices'
import { playSound, seekSound, stopSound, useNowPlaying } from '../lib/soundPlayer'
import { useHelperState } from '../hooks/useHelper'
import { rich, say } from '../text/say'
import CommandPreview from './CommandPreview'
import { H, W } from './FlowMap'
import Loading from './Loading'
import { useGlide } from './VoiceMode'
import type { Project, Step } from './ProjectsPanel'

/**
 * Project mode for the sound style: Stable Audio 3, a diffusion model that
 * makes sound, with adapters trained on one song. The page has the song first,
 * then how each adapter was trained, then the same prompts side by side, a
 * clip each, and last a prompt of the student's own. The recordings, adapters
 * and examples are a set in workspace/sounds/, which comes as a zip: what was
 * made, how, and whose it is are read from its manifest, not written here.
 */

type Size = 'small' | 'medium'
interface Clip {
  file: string
  col: string
  row: string
  size?: Size
}
export interface SoundSet {
  folder: string
  created?: string
  kind: 'sounds'
  title: string
  credit: string
  license: string
  originals: { file: string; name: string; about: string; used: string }[]
  parts: { file: string; name: string }[]
  captions: string[]
  models: { id: string; name: string; size: Size; trainedOn: string; about: string; clips?: number; steps?: number; minutes?: number; adapter?: string }[]
  groups: { id: string; name: string; question: string; prompt: string | null; settings: string; found?: string; clips: Clip[] }[]
}
export interface MadeSounds {
  folder: string
  created?: string
  kind: 'sounds-made'
  items: { file: string; prompt: string; modelName: string; size: Size; adapter: boolean; strength?: number; seed: number; seconds: number; take: string }[]
}
/** What the card's page shows: the route's steps, the set if it is here, and what was made with it. */
export interface SoundFacts {
  steps: Step[]
  set?: SoundSet
  made?: MadeSounds
  /** the sizes of Stable Audio 3 on this Mac */
  sizes: Size[]
  zip: string
}

type P = [number, number]
const VIEW = { x: 30, y: 60, w: 1170, h: 320 }
const F = { h: 30, rows: [VIEW.y + 8, VIEW.y + 50, VIEW.y + 92], height: 130 }
const STRIP_ZOOM = { base: 820, min: 520 }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (x: number) => Math.min(1, Math.max(0, x))
/** Three lines: the model on top, the recordings' way to an adapter and a sound in the middle, your prompt below. */
const BOXES: Record<string, { name: () => string; caption: () => string; at: P; row: number; input?: boolean }> = {
  model: { name: () => say('projects.sound.box.model'), caption: () => say('projects.sound.cap.model'), at: [60, 80], row: 0 },
  recordings: { name: () => say('projects.sound.box.recordings'), caption: () => say('projects.sound.cap.recordings'), at: [60, 190], row: 1, input: true },
  clips: { name: () => say('projects.sound.box.clips'), caption: () => say('projects.sound.cap.clips'), at: [300, 190], row: 1 },
  adapter: { name: () => say('projects.sound.box.adapter'), caption: () => say('projects.sound.cap.adapter'), at: [590, 190], row: 1 },
  sound: { name: () => say('projects.sound.box.sound'), caption: () => say('projects.sound.cap.sound'), at: [820, 190], row: 1 },
  compare: { name: () => say('projects.sound.box.compare'), caption: () => say('projects.sound.cap.compare'), at: [1000, 190], row: 1 },
  prompt: { name: () => say('projects.sound.box.prompt'), caption: () => say('projects.sound.cap.prompt'), at: [60, 300], row: 2, input: true },
}
type Link = [string, string]
const ROUTE_WIRES: Link[] = [['recordings', 'clips'], ['clips', 'adapter'], ['adapter', 'sound'], ['sound', 'compare'], ['model', 'adapter'], ['model', 'sound'], ['prompt', 'sound']]

/** The schematic over the page, folding into the strip as it scrolls. */
export default function SoundMode({ project, step, onStep, whole, onZoom }: { project: Project; step: number; onStep: (n: number) => void; whole: boolean; onZoom: () => void }) {
  const steps = project.sound!.steps
  const pxRef = useRef(MAX_PX)
  const { space, self, scroll, focus, stepNow, width, pick } = useRoutePage({ step, project: project.id, onStep, stripPx: () => (F.height * pxRef.current) / stripZoom(pxRef.current, STRIP_ZOOM.base, STRIP_ZOOM.min), line: 'voice-mode__line' })
  const light = focus && focus in BOXES ? focus : (steps[stepNow - 1]?.node ?? 'recordings')
  const px = width || MAX_PX
  const { w: VW, zoom, sx } = mapWidth(px, VIEW.w, STRIP_ZOOM)
  const zx = useGlide(whole ? VIEW.x : Math.min(VIEW.x + VW - zoom, Math.max(VIEW.x, sx(BOXES[light].at[0]) + W / 2 - zoom / 2)))
  const zw = useGlide(whole ? VW : zoom)
  pxRef.current = px
  const open = (VIEW.h * px) / VW
  // each px scrolled takes a px off the map's height, until it is the strip
  const want = Math.max((F.height * px) / zw, open - scroll)
  const f = clamp((want * VW - px * VIEW.h) / (px * (F.height - VIEW.h) - want * (zw - VW)))
  const view = { x: lerp(VIEW.x, zx, f), w: lerp(VW, zw, f), h: lerp(VIEW.h, F.height, f) }
  useEffect(() => stopSound, [])

  const boxH = lerp(H, F.h, f)
  const early = clamp(1 - f * 3)
  const pos = (id: string): P => [sx(BOXES[id].at[0]), lerp(BOXES[id].at[1], F.rows[BOXES[id].row], f)]
  const wire = ([a, b]: Link) => {
    const [ax, ay] = pos(a)
    const [bx, by] = pos(b)
    if (Math.abs(ay - by) < 1) return `M${ax + W},${ay + boxH / 2} H${bx}`
    return `M${ax + W},${ay + boxH / 2} H${bx + W / 2} V${by > ay ? by : by + boxH}`
  }
  const first = steps.findIndex((s) => !s.done)

  return (
    <>
      <div className="voice-mode__line">
        <div ref={self} className="voice-band__frame">
          <figure className="voice-band research-band" aria-label={say('projects.schematic.label', { project: project.title })}>
            <svg viewBox={`${view.x} ${VIEW.y} ${view.w} ${view.h}`} className="voice-band__svg">
              <defs>
                <marker id="sound-end" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
                  <path d="M0 0.5 L7.5 4 L0 7.5" className="voice-band__tip" />
                </marker>
              </defs>
              {ROUTE_WIRES.map((w) => (
                <path key={w.join('-')} d={wire(w)} className="voice-band__route" markerEnd="url(#sound-end)" />
              ))}
              {Object.entries(BOXES).map(([id, b]) => {
                const [x, y] = pos(id)
                const n = steps.findIndex((s) => s.node === id)
                const st = n < 0 ? '' : steps[n].done ? 'is-done' : n === first ? 'is-now' : 'is-waiting'
                const go = () => {
                  if (whole) onZoom()
                  pick(id)
                }
                return (
                  <g
                    key={id}
                    className={`voice-band__node is-on ${st} ${id === light ? 'is-open' : ''} ${n >= 0 ? 'is-step' : ''}`.replace(/\s+/g, ' ').trim()}
                    role={n >= 0 ? 'button' : undefined}
                    tabIndex={n >= 0 ? 0 : undefined}
                    aria-label={n >= 0 ? `${n + 1} ${steps[n].name}` : undefined}
                    onClick={() => n >= 0 && go()}
                    onKeyDown={(e) => n >= 0 && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), go())}
                  >
                    <title>{n >= 0 ? steps[n].name : b.caption()}</title>
                    <rect x={x} y={y} width={W} height={boxH} className={`voice-band__box ${b.input ? 'is-input' : ''}`.trim()} />
                    <text x={x + 12} y={y + boxH / 2 + 5} className="voice-band__name">
                      {b.name()}
                    </text>
                    {n >= 0 && (
                      <text x={x + W - 10} y={y + boxH / 2 + 5} textAnchor="end" className="voice-band__num">
                        {n + 1}
                      </text>
                    )}
                    {early > 0 && (
                      <text x={x} y={y + boxH + 15} className="voice-band__caption" style={{ opacity: early }}>
                        {b.caption()}
                      </text>
                    )}
                  </g>
                )
              })}
            </svg>
          </figure>
        </div>
      </div>
      <div ref={space} className="voice-mode" style={{ height: `${open / 16}rem` }} />
    </>
  )
}

/** A step's own view, in place of a tab. */
export function SoundView({ step, facts }: { step: Step; facts: SoundFacts }) {
  const { set } = facts
  if (!set) return step.view === 'sound-originals' ? <p className="research-note sound-text">{rich('projects.sound.notHere', { zip: facts.zip })}</p> : null
  if (step.view === 'sound-originals') return <Originals set={set} />
  if (step.view === 'sound-training') return <Training set={set} />
  if (step.view === 'sound-compare') return <Compare set={set} />
  if (step.view === 'sound-prompt') return <Prompt set={set} facts={facts} />
  return null
}

const clock = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '–:––')

/** One clip: its name is the button that plays it, and while it is the one chosen, a line for where it is. */
function ClipButton({ path, group, label, name, heard }: { path: string; group: string; label: string; name?: string; heard: string }) {
  const now = useNowPlaying()
  const { keep } = useSoundChoices()
  const mine = now.src === path
  const playing = mine && now.playing
  return (
    <div className={`sound-clip ${mine ? 'is-on' : ''}`.trim()}>
      <button
        type="button"
        className="sound-clip__play"
        aria-label={playing ? say('projects.sound.pause', { label }) : say('projects.sound.play', { label })}
        onClick={() => {
          void playSound(path, group, keep)
          heardSound(heard)
        }}
      >
        {playing ? <Stop size={1} /> : <Run size={1} />}
        {name && <span>{name}</span>}
      </button>
      {mine && (
        <>
          <input type="range" min={0} max={Number.isFinite(now.length) ? now.length : 0} step={0.05} value={now.at} aria-label={label} onChange={(e) => seekSound(Number(e.target.value))} />
          <span className="label label--muted sound-clip__time">
            {clock(now.at)} / {clock(now.length)}
          </span>
        </>
      )}
      {now.failed === path && <span className="voice-choice__warn">{say('projects.sound.cantPlay')}</span>}
    </div>
  )
}

function Originals({ set }: { set: SoundSet }) {
  return (
    <div className="dream-view sound-view">
      <p className="sound-text">{say('projects.sound.originals.about')}</p>
      <div className="sound-originals">
        {set.originals.map((o) => (
          <article key={o.file} className="sound-original">
            <h3>{o.name}</h3>
            <ClipButton path={`sounds/${set.folder}/${o.file}`} group="originals" label={o.name} heard="originals" />
            <p>{o.about}</p>
            <p className="research-note">
              {say('projects.sound.originals.used')}: {o.used}
            </p>
          </article>
        ))}
      </div>
      <p className="sound-credit">{set.credit}</p>
    </div>
  )
}

function Training({ set }: { set: SoundSet }) {
  const sizes: [string, string, string][] = [
    [say('projects.sound.sizes.parameters'), '433 million', '1.4 billion'],
    [say('projects.sound.sizes.compressor'), 'SAME-Small', 'SAME-Large'],
    [say('projects.sound.sizes.download'), '1.7 GB', '5.2 GB'],
    [say('projects.sound.sizes.memory'), '2.1 GB', '4.0 GB'],
    [say('projects.sound.sizes.time'), '4 s', '13 s'],
  ]
  return (
    <div className="dream-view sound-view">
      <p className="sound-text">{rich('projects.sound.training.adapter')}</p>
      <p className="sound-text">{say('projects.sound.training.how')}</p>
      <div className="sound-text">
        <p>{say('projects.sound.training.captions')}</p>
        <ul className="sound-captions">
          {set.captions.map((c) => (
            <li key={c}>
              <code>{c}</code>
            </li>
          ))}
        </ul>
      </div>
      <section>
        <h3 className="label">{say('projects.sound.parts.title')}</h3>
        <p className="sound-text">{say('projects.sound.parts.about')}</p>
        <div className="sound-parts">
          {set.parts.map((p) => (
            <ClipButton key={p.file} path={`sounds/${set.folder}/${p.file}`} group="parts" label={p.name} name={p.name} heard="parts" />
          ))}
        </div>
      </section>
      <section>
        <h3 className="label">{say('projects.sound.training.models')}</h3>
        <p className="sound-text">{say('projects.sound.training.difference')}</p>
        <div className="sound-scroll">
          <table className="sound-table">
            <thead>
              <tr>
                {[say('projects.sound.table.model'), say('projects.sound.table.on'), say('projects.sound.table.training'), say('projects.sound.table.result')].map((h) => (
                  <th key={h} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {set.models.map((m) => (
                <tr key={m.id}>
                  <th scope="row">{m.name}</th>
                  <td>{m.trainedOn}</td>
                  <td>{m.steps ? say('projects.sound.table.trainingLine', { clips: m.clips ?? 0, steps: m.steps.toLocaleString('en-US'), minutes: m.minutes ?? 0 }) : say('projects.sound.table.none')}</td>
                  <td>{m.about}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h3 className="label">{say('projects.sound.sizes.title')}</h3>
        <p className="sound-text">{say('projects.sound.sizes.about')}</p>
        <div className="sound-scroll">
          <table className="sound-table is-sizes">
            <thead>
              <tr>
                <td />
                <th scope="col">{say('projects.sound.sizes.small')}</th>
                <th scope="col">{say('projects.sound.sizes.medium')}</th>
              </tr>
            </thead>
            <tbody>
              {sizes.map(([what, small, medium]) => (
                <tr key={what}>
                  <th scope="row">{what}</th>
                  <td>{small}</td>
                  <td>{medium}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

/** The comparisons: one open at a time, its clips in a table, a column for each version and a row for each seed. */
function Compare({ set }: { set: SoundSet }) {
  const c = useSoundChoices()
  const at = Math.max(0, set.groups.findIndex((g) => g.id === c.group))
  const g = set.groups[at]
  if (!g) return null
  const cols = [...new Set(g.clips.map((x) => x.col))]
  const rows = [...new Set(g.clips.map((x) => x.row))]
  return (
    <div className="dream-view sound-view">
      <p className="sound-text">{say('projects.sound.compare.about')}</p>
      <p className="sound-text">{rich('projects.sound.compare.terms')}</p>
      <div className="sound-compare">
        <div className="sound-groups" role="radiogroup" aria-label={say('projects.sound.compare.pick')}>
          {set.groups.map((x) => (
            <button key={x.id} type="button" role="radio" aria-checked={x.id === g.id} className={`sound-group ${x.id === g.id ? 'is-on' : ''}`.trim()} onClick={() => chooseSound('group', x.id)}>
              {x.name}
            </button>
          ))}
        </div>
        <section className="sound-open" aria-label={g.name}>
          <h3>{g.name}</h3>
          <p>{g.question}</p>
          <dl className="sound-settings">
            {g.prompt && (
              <>
                <dt>{say('projects.sound.compare.prompt')}</dt>
                <dd>{g.prompt}</dd>
              </>
            )}
            <dt>{say('projects.sound.compare.settings')}</dt>
            <dd>{g.settings}</dd>
          </dl>
          <div role="radiogroup" className="sound-keep" aria-label={say('projects.sound.compare.keep')}>
            {[true, false].map((k) => (
              <button key={String(k)} type="button" role="radio" aria-checked={c.keep === k} className="sound-keep__way" onClick={() => chooseSound('keep', k)}>
                {c.keep === k ? '●' : '○'} {k ? say('projects.sound.compare.keep') : say('projects.sound.compare.restart')}
              </button>
            ))}
          </div>
          {/* a card for each version, its takes in it: side by side on a wide page, one under the other on a phone */}
          <div className="sound-versions">
            {cols.map((col) => {
              const mine = g.clips.filter((x) => x.col === col)
              return (
                <div key={col} className={`sound-version ${mine[0].size === 'medium' ? 'is-medium' : ''}`.trim()}>
                  <h4>{col}</h4>
                  {rows.map((row) => {
                    const clip = mine.find((x) => x.row === row)
                    return clip && <ClipButton key={row} path={`sounds/${set.folder}/${clip.file}`} group={g.id} label={`${col}, ${row}`} name={row} heard="compare" />
                  })}
                </div>
              )
            })}
          </div>
          {g.found && (
            <p>
              <span className="label label--muted">{say('projects.sound.compare.found')}</span> {g.found}
            </p>
          )}
          {at < set.groups.length - 1 && (
            <button type="button" className="text-button sound-next" onClick={() => chooseSound('group', set.groups[at + 1].id)}>
              {say('projects.sound.compare.next')}
            </button>
          )}
        </section>
      </div>
    </div>
  )
}

const GB: Record<Size, string> = { small: '1.7', medium: '5.2' }

/** A prompt of the student's own: the adapter, its strength, the command it runs, and everything made so far, newest first. */
function Prompt({ set, facts }: { set: SoundSet; facts: SoundFacts }) {
  const c = useSoundChoices()
  const { status } = useHelperState()
  const [busy, setBusy] = useState('')
  const [failed, setFailed] = useState(false)
  const adapters = set.models.filter((m) => m.adapter)
  // the largest model that is on this Mac first; or else the small one, the smaller download
  const model = adapters.find((m) => m.id === c.with) ?? adapters.findLast((m) => facts.sizes.includes(m.size)) ?? adapters.findLast((m) => m.size === 'small')
  if (!model) return null
  const here = facts.sizes.includes(model.size)
  const seed = /^\d{1,9}$/.test(c.seed.trim()) ? c.seed.trim() : ''
  const prompt = c.prompt.trim() || say('projects.sound.try.placeholder')
  const command = joinWords(['sound', 'make', set.folder, prompt, '--with', model.id, '--strength', String(c.strength), '--seconds', String(c.seconds), ...(seed ? ['--seed', seed] : []), ...(c.compare ? ['--compare'] : [])])
  const get = joinWords(['sound', 'get', model.size])
  const run = async (line: string) => {
    setBusy(line)
    setFailed(false)
    setFailed(!(await runCommand(line)))
    setBusy('')
  }
  const items = facts.made?.items ?? []
  const takes = [...new Set(items.map((i) => i.take))].reverse().map((t) => items.filter((i) => i.take === t))
  const memory = status?.memoryGB

  return (
    <div className="dream-view sound-view">
      <p className="sound-text">{say('projects.sound.try.about')}</p>
      <form
        className="sound-try"
        onSubmit={(e) => {
          e.preventDefault()
          if (here && !busy) void run(command)
        }}
      >
        <label className="field sound-try__prompt">
          <span className="label label--muted">{say('projects.sound.try.prompt')}</span>
          <input type="text" value={c.prompt} maxLength={400} placeholder={say('projects.sound.try.placeholder')} onChange={(e) => chooseSound('prompt', e.target.value)} />
        </label>
        <label className="field">
          <span className="label label--muted">{say('projects.sound.try.with')}</span>
          <select value={model.id} onChange={(e) => chooseSound('with', e.target.value)}>
            {adapters.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="label label--muted">{say('projects.sound.try.strength', { n: c.strength })}</span>
          <input type="range" min={0.1} max={1} step={0.1} value={c.strength} onChange={(e) => chooseSound('strength', Number(e.target.value))} />
        </label>
        <label className="field">
          <span className="label label--muted">{say('projects.sound.try.seconds', { n: c.seconds })}</span>
          <input type="range" min={10} max={120} step={10} value={c.seconds} onChange={(e) => chooseSound('seconds', Number(e.target.value))} />
        </label>
        <label className="field">
          <span className="label label--muted">{say('projects.sound.try.seed')}</span>
          <input type="text" inputMode="numeric" value={c.seed} onChange={(e) => chooseSound('seed', e.target.value.replace(/\D/g, '').slice(0, 9))} />
        </label>
        <button type="button" role="checkbox" aria-checked={c.compare} className="sound-keep__way" onClick={() => chooseSound('compare', !c.compare)}>
          {c.compare ? '■' : '□'} {say('projects.sound.try.compare')}
        </button>
      </form>
      {!here && (
        <>
          <p className="sound-text">{rich('projects.sound.try.needs', { size: model.size, gb: GB[model.size] })}</p>
          <CommandPreview command={get} onRun={() => void run(get)} disabled={!!busy} running={busy === get} label={say('projects.step.run')} />
        </>
      )}
      {model.size === 'medium' && memory !== undefined && memory < 32 && <p className="sound-text voice-choice__warn">{say('projects.sound.try.memory', { memory })}</p>}
      <CommandPreview command={command} onRun={() => void run(command)} disabled={!here || !!busy} running={busy === command} label={say('projects.sound.try.make')} />
      {busy === command && <Loading label={say('projects.sound.try.busy')} about={(model.size === 'medium' ? 20 : 10) * (c.compare ? 2 : 1)} />}
      {failed && <p className="voice-choice__warn">{say('projects.sound.try.failed')}</p>}
      {takes.length > 0 && (
        <section>
          <h3 className="label">{say('projects.sound.try.made')}</h3>
          <div className="sound-takes">
            {takes.map((take) => (
              <article key={take[0].take} className="sound-take">
                <p>{take[0].prompt}</p>
                <span className="label label--muted">{say('projects.sound.try.madeLine', { seed: take[0].seed, seconds: take[0].seconds })}</span>
                {take.map((i) => {
                  const name = i.adapter ? say('projects.sound.try.madeWith', { name: i.modelName, strength: i.strength ?? 0 }) : i.modelName
                  return <ClipButton key={i.file} path={`sounds/${facts.made!.folder}/${i.file}`} group={i.take} label={`${i.prompt}, ${name}`} name={name} heard="made" />
                })}
              </article>
            ))}
          </div>
        </section>
      )}
      <p className="research-note">
        Powered by Stability AI ·{' '}
        <a className="text-link" href="https://stability.ai/community-license" target="_blank" rel="noreferrer">
          {say('projects.sound.license.stability')}
        </a>{' '}
        ·{' '}
        <a className="text-link" href="https://ai.google.dev/gemma/terms" target="_blank" rel="noreferrer">
          {say('projects.sound.license.gemma')}
        </a>
      </p>
    </div>
  )
}
