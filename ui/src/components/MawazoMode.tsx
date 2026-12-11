import { useCallback, useEffect, useRef, useState } from 'react'
import { HF_BASES } from '@shared/library'
import { useRoutePage } from '../lib/routePage'
import { NODES, WIRES, W, H, stretchWire } from './FlowMap'
import { MAX_PX, mapWidth, stripZoom } from '../lib/mapWidth'
import { Choice, Decision, useGlide } from './VoiceMode'
import { useHelperEvent, useHelperState } from '../hooks/useHelper'
import { readFile } from '../lib/workspace'
import { chooseMawazo, MAWAZO_WAYS, useMawazoChoices, type MawazoWay } from '../lib/mawazoChoices'
import { say } from '../text/say'
import type { MawazoFacts, Project, Step } from './ProjectsPanel'
import PackedOptions from './PackedOptions'
import OfflineBox from './OfflineBox'

/**
 * Project mode for Mawazo, Radhia Adam's project: a website and desktop widget
 * that asks questions back. The schematic is the Start map's language-model
 * band, as a character's voice has it, with one box added where the Start map
 * has the reading list: the widget, outside Variable Machine, which calls the
 * model in Ollama. The route the decisions draw is lit and numbered; the rest
 * stays faint. As the page scrolls the map folds into a strip at the top.
 * Two steps have views of their own in place of a tab: the widget's test,
 * which talks to the model as the widget will, and the hand-in.
 */

interface Box {
  id: string
  name: string
  x: number
  y: number
  input?: boolean
}
/** the band of the Start map Mawazo can use, and the widget where the reading list is */
const BAND = ['models', 'words', 'modelfile', 'data', 'train', 'prefer', 'adapters', 'chat', 'share']
const WIDGET: Box = { id: 'widget', name: 'widget', x: 1000, y: 190 }
const BOXES: Box[] = [...NODES.filter((n) => BAND.includes(n.id)).map((n) => ({ id: n.id, name: n.name ?? n.id, x: n.x, y: n.y, input: n.kind === 'input' })), WIDGET]
const box = (id: string) => BOXES.find((b) => b.id === id)!
const VIEW = { x: 30, y: 30, w: 1170, h: 360 }

/** The wires each way lights (from → to); chat → widget is Mawazo's own. */
const STEER: [string, string][] = [['models', 'modelfile'], ['modelfile', 'chat'], ['chat', 'widget']]
const TRAIN: [string, string][] = [...STEER, ['words', 'data'], ['data', 'train'], ['models', 'train'], ['train', 'adapters'], ['adapters', 'chat'], ['adapters', 'share']]
const LIT: Record<MawazoWay, [string, string][]> = { steer: STEER, train: TRAIN, prefer: [...TRAIN, ['chat', 'data'], ['data', 'prefer'], ['prefer', 'adapters']] }

type State = 'done' | 'now' | 'waiting'
const STATE_WORDS: Record<State, () => string> = { done: () => say('projects.step.done'), now: () => say('projects.schematic.now'), waiting: () => say('projects.schematic.waiting') }
const stateOf = (steps: Step[], i: number): State => {
  const now = steps.findIndex((s) => !s.done)
  return steps[i].done ? 'done' : i === now ? 'now' : 'waiting'
}
/** boxes with a decision on the page, so a click on one scrolls to it even when no step sits there */
const DECIDED = new Set(['models', 'data', 'widget', 'share'])
const F = { h: 30, gap: 22, pad: 8, level: (k: number) => 7 + 5 * k }
const STRIP_ZOOM = { base: 820, min: 520 }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (x: number) => Math.min(1, Math.max(0, x))

/**
 * Where each box of the route goes when the map folds: its x, and the first of
 * the middle, bottom and top rows that has no box at that x yet. A base model
 * leads the top row and your rows the bottom one.
 */
function foldLayout(facts: MawazoFacts, lit: [string, string][]) {
  const order: string[] = []
  for (const id of [...lit.flat(), ...facts.steps.map((st) => st.node ?? '')]) if (id && BOXES.some((b) => b.id === id) && !order.includes(id)) order.push(id)
  const x = (id: string) => box(id).x
  const row: Record<string, number> = {}
  const two = order.includes('models') && order.includes('words')
  for (const id of order) {
    if (two && id === 'models') row[id] = 0
    else if (two && id === 'words') row[id] = 2
    else row[id] = [1, 2, 0].find((r) => !order.some((o) => o !== id && row[o] === r && x(o) === x(id))) ?? 1
  }
  const used = [...new Set(Object.values(row))].sort()
  const between = (a: string, b: string) => order.some((o) => o !== a && o !== b && row[o] === row[a] && x(o) > Math.min(x(a), x(b)) && x(o) < Math.max(x(a), x(b)))
  const backs = lit.filter(([a, b]) => row[a] === row[b] && x(b) < x(a))
  const skips = lit.filter(([a, b]) => row[a] === row[b] && x(b) > x(a) && between(a, b))
  const over = backs.length ? F.level(backs.length - 1) : 0
  const under = skips.length ? F.level(skips.length - 1) : 0
  const gap = Math.max(F.gap, backs.length ? F.level(backs.length - 1) + 10 : 0)
  const top = VIEW.y + F.pad + over
  const y = Object.fromEntries(order.map((id) => [id, top + used.indexOf(row[id]) * (F.h + gap)]))
  const height = F.pad * 2 + over + under + used.length * F.h + (used.length - 1) * gap
  return { order, row, x, y, height, backs, skips }
}
type Fold = ReturnType<typeof foldLayout>

/** The schematic over Mawazo's page: the band, folding into the strip as the page scrolls. */
export default function MawazoMode({ project, step, onStep, whole, onZoom }: { project: Project; step: number; onStep: (n: number) => void; whole: boolean; onZoom: () => void }) {
  const facts = project.mawazo!
  const lit = LIT[facts.way]
  const fold = foldLayout(facts, lit)
  const pxRef = useRef(MAX_PX)
  const { space, self, scroll, focus, stepNow, width, pick } = useRoutePage({ step, project: project.id, onStep, stripPx: () => (fold.height * pxRef.current) / stripZoom(pxRef.current, STRIP_ZOOM.base, STRIP_ZOOM.min), line: 'voice-mode__line' })
  const lightId = focus && fold.order.includes(focus) ? focus : facts.steps[stepNow - 1]?.node
  const lightBox = lightId ? BOXES.find((b) => b.id === lightId) : undefined
  const px = width || MAX_PX
  const { w: VW, zoom, sx } = mapWidth(px, VIEW.w, STRIP_ZOOM)
  const zoomX = Math.min(VIEW.x + VW - zoom, Math.max(VIEW.x, (lightBox ? sx(lightBox.x) + W / 2 : VIEW.x) - zoom / 2))
  const zx = useGlide(whole ? VIEW.x : zoomX)
  const zw = useGlide(whole ? VW : zoom)
  pxRef.current = px
  const open = (VIEW.h * px) / VW
  const want = Math.max((fold.height * px) / zw, open - scroll)
  const t = clamp((want * VW - px * VIEW.h) / (px * (fold.height - VIEW.h) - want * (zw - VW)))
  const view = { x: lerp(VIEW.x, zx, t), w: lerp(VW, zw, t), h: lerp(VIEW.h, fold.height, t) }

  return (
    <>
      <div className="voice-mode__line">
        <div ref={self} className="voice-band__frame">
          <Schematic project={project} facts={facts} lit={lit} fold={fold} t={t} view={view} sx={sx} open={stepNow} light={lightId} pick={(b) => { if (whole) onZoom(); pick(b) }} />
        </div>
      </div>
      <div ref={space} className="voice-mode" style={{ height: `${open / 16}rem` }} />
    </>
  )
}

function Schematic({ project, facts, lit, fold, t, view, sx, open, light, pick }: { project: Project; facts: MawazoFacts; lit: [string, string][]; fold: Fold; t: number; view: { x: number; w: number; h: number }; sx: (x: number) => number; open: number; light?: string; pick: (box: string) => void }) {
  const onRoute = new Set(fold.order)
  const stepsAt = (id: string) => facts.steps.map((s, i) => ({ s, i })).filter((x) => x.s.node === id)
  const nodeState = (id: string): State | null => {
    const at = stepsAt(id)
    if (!at.length) return null
    const states = at.map((x) => stateOf(facts.steps, x.i))
    return states.includes('now') ? 'now' : states.every((x) => x === 'done') ? 'done' : 'waiting'
  }
  const isLit = (from: string, to: string) => lit.some(([a, b]) => a === from && b === to)
  const boxH = lerp(H, F.h, t)
  const pos = (id: string) => {
    const b = box(id)
    return { x: sx(b.x), y: onRoute.has(id) ? lerp(b.y, fold.y[id], t) : b.y }
  }
  const early = clamp(1 - t * 3)

  // the route's wires, from where the boxes are now (as a character's voice draws them)
  const wire = (a: string, b: string) => {
    const A = pos(a)
    const B = pos(b)
    const h = boxH
    // the widget hangs under the chat box: straight down its right side
    if (a === 'chat' && b === 'widget' && Math.abs(A.x - B.x) < 1) return `M${A.x + W - 20},${B.y > A.y ? A.y + h : A.y} V${B.y > A.y ? B.y : B.y + h}`
    const sameRow = fold.row[a] === fold.row[b]
    const back = fold.backs.some(([p, q]) => p === a && q === b)
    const skip = fold.skips.some(([p, q]) => p === a && q === b)
    if (sameRow && (back || skip)) {
      const k = (back ? fold.backs : fold.skips).findIndex(([p, q]) => p === a && q === b)
      const y = back ? Math.min(A.y, B.y) - F.level(k) : Math.max(A.y, B.y) + h + F.level(k)
      const from = A.x + W / 2 + (back ? -12 : 12)
      const to = B.x + W / 2 + (back ? 12 : -12)
      return `M${from},${back ? A.y : A.y + h} V${y} H${to} V${back ? B.y : B.y + h}`
    }
    if (sameRow) {
      const mid = (A.x + W + B.x) / 2
      return `M${A.x + W},${A.y + h / 2} H${mid} V${B.y + h / 2} H${B.x}`
    }
    const below = fold.row[b] > fold.row[a]
    if (Math.abs(A.x - B.x) < 1) return `M${A.x + W - 20},${below ? A.y + h : A.y} V${below ? B.y : B.y + h}`
    const clear = !fold.order.some((o) => o !== a && o !== b && fold.row[o] === fold.row[a] && sx(fold.x(o)) > A.x && sx(fold.x(o)) < B.x + W / 2)
    if (B.x > A.x + W && clear) return `M${A.x + W},${A.y + h / 2} H${B.x + W / 2 + 14} V${below ? B.y : B.y + h}`
    return `M${A.x + W / 2 - 14},${below ? A.y + h : A.y} V${B.y + h * 0.75} H${B.x > A.x ? B.x : B.x + W}`
  }
  const own = (a: string, b: string) => !WIRES.some((w) => w.from === a && w.to === b)

  return (
    <figure className="voice-band" aria-label={t === 1 ? say('projects.voice.mode.line') : say('projects.schematic.label', { project: project.title })}>
      <svg viewBox={`${view.x} ${VIEW.y} ${view.w} ${view.h}`} className="voice-band__svg">
        <defs>
          <marker id="mawazo-end" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
            <path d="M0 0.5 L7.5 4 L0 7.5" className="voice-band__tip" />
          </marker>
        </defs>
        {/* the Start map's wires, as it draws them; they give way to the route's as the map folds */}
        {early > 0 &&
          WIRES.filter((w) => BAND.includes(w.from) && BAND.includes(w.to)).map((w) => stretchWire(w, sx)).map((w) => {
            const on = isLit(w.from, w.to)
            return (
              <g key={`${w.from}-${w.to}-${w.label}`} className={`voice-band__wire ${on ? 'is-lit' : ''}`.trim()} style={{ opacity: early }}>
                <polyline points={w.points.map((p) => p.join(',')).join(' ')} markerEnd="url(#mawazo-end)" />
                {on && (
                  <text x={w.at[0]} y={w.at[1]} textAnchor={w.anchor ?? 'start'} className="voice-band__label">
                    {w.label}
                  </text>
                )}
              </g>
            )
          })}
        {/* the route's wires: all of them once folding, and from the start the ones the Start map hasn't */}
        {lit.map(([a, b]) =>
          t > 0 || own(a, b) ? (
            <g key={`${a}-${b}`}>
              <path d={wire(a, b)} className="voice-band__route" style={{ opacity: own(a, b) ? 1 : clamp(t * 3) }} markerEnd="url(#mawazo-end)" />
              {own(a, b) && early > 0 && (
                <text x={pos(a).x + W - 26} y={(pos(a).y + boxH + pos(b).y) / 2 + 4} textAnchor="end" className="voice-band__label" style={{ opacity: early }}>
                  {say('projects.mawazo.mode.wireWidget')}
                </text>
              )}
            </g>
          ) : null,
        )}
        {BOXES.map((n) => {
          const at = stepsAt(n.id)
          const st = nodeState(n.id)
          const on = onRoute.has(n.id)
          const isOpen = at.some((x) => x.i + 1 === open)
          const isLight = n.id === light
          const target = at.find((x) => !x.s.done) ?? at[0]
          const p = pos(n.id)
          if (!on && (t === 1 || n.id === 'widget')) return null
          const can = on && (!!target || DECIDED.has(n.id))
          const name = n.id === 'widget' ? say('projects.mawazo.mode.boxWidget') : n.name
          return (
            <g
              key={n.id}
              className={`voice-band__node ${on ? 'is-on' : ''} ${st ? `is-${st}` : ''} ${isLight ? 'is-open' : ''} ${can ? 'is-step' : ''}`.trim()}
              style={on ? undefined : { opacity: 0.22 * (1 - t) }}
              role={can ? 'button' : undefined}
              tabIndex={can ? 0 : undefined}
              aria-current={isOpen ? 'step' : undefined}
              aria-label={target ? `${at.map((x) => x.i + 1).join(', ')} ${target.s.name}` : can ? name : undefined}
              onClick={() => can && pick(n.id)}
              onKeyDown={(e) => can && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), pick(n.id))}
            >
              <title>{target ? target.s.name : name}</title>
              <rect x={p.x} y={p.y} width={W} height={boxH} className={`voice-band__box ${n.input ? 'is-input' : ''}`.trim()} />
              <text x={p.x + 12} y={p.y + boxH / 2 + 5} className="voice-band__name">
                {name}
              </text>
              {at.length > 0 && (
                <text x={p.x + W - 10} y={p.y + boxH / 2 + 5} textAnchor="end" className="voice-band__num">
                  {st === 'done' && !isOpen && t === 1 ? '✓' : at.map((x) => x.i + 1).join(' · ')}
                </text>
              )}
              {on && early > 0 && (
                <text x={p.x} y={p.y + boxH + 16} className="voice-band__caption" style={{ opacity: early }}>
                  {st ? STATE_WORDS[st]() : n.id === 'widget' ? say('projects.mawazo.mode.capWidget') : ''}
                </text>
              )}
              {n.id === 'widget' && on && early > 0 && (
                <text x={p.x} y={p.y - 7} className="research-band__new" style={{ opacity: early }}>
                  {say('projects.mawazo.mode.outside')}
                </text>
              )}
            </g>
          )
        })}
        {/* the way: a fork where the routes leave the models box */}
        {early > 0 && (
          <g className="voice-band__fork" style={{ opacity: early }}>
            <polygon points={`${sx(72)},146 ${sx(82)},156 ${sx(72)},166 ${sx(62)},156`} />
            <text x={sx(90)} y={161}>
              {`◇ ${WAY_WORDS[facts.way]().name}`}
            </text>
          </g>
        )}
      </svg>
    </figure>
  )
}

/** Each way in words: its name, its tabs, and what it costs and changes. Literal keys, so the build can check every one is used. */
const WAY_WORDS: Record<MawazoWay, () => { name: string; tab: string; time: string; disk: string; needs: string; changes: string }> = {
  steer: () => ({ name: say('projects.mawazo.way.steer'), tab: say('projects.mawazo.way.steer.tab'), time: say('projects.mawazo.way.steer.time'), disk: say('projects.mawazo.way.steer.disk'), needs: say('projects.mawazo.way.steer.needs'), changes: say('projects.mawazo.way.steer.changes') }),
  train: () => ({ name: say('projects.mawazo.way.train'), tab: say('projects.mawazo.way.train.tab'), time: say('projects.mawazo.way.train.time'), disk: say('projects.mawazo.way.train.disk'), needs: say('projects.mawazo.way.train.needs'), changes: say('projects.mawazo.way.train.changes') }),
  prefer: () => ({ name: say('projects.mawazo.way.prefer'), tab: say('projects.mawazo.way.prefer.tab'), time: say('projects.mawazo.way.prefer.time'), disk: say('projects.mawazo.way.prefer.disk'), needs: say('projects.mawazo.way.prefer.needs'), changes: say('projects.mawazo.way.prefer.changes') }),
}

/** The decisions under the schematic: the way as a fork of three, then the ones its route has. */
export function MawazoDecisions({ project }: { project: Project }) {
  const facts = project.mawazo!
  const c = useMawazoChoices()
  const { status } = useHelperState()
  const memory = status?.memoryGB ?? 16
  const training = c.way !== 'steer'

  return (
    <section className="voice-decisions" aria-label={say('projects.mawazo.decisions')}>
      <OfflineBox items={facts.offline} />
      <div className="voice-fork" data-box="models" role="radiogroup" aria-label={say('projects.mawazo.decision.way')}>
        <h3 className="label voice-decision__q">{`◇ ${say('projects.mawazo.decision.way')}`}</h3>
        <PackedOptions>
          {MAWAZO_WAYS.map((w) => {
            const x = WAY_WORDS[w]()
            return (
              <button key={w} type="button" role="radio" aria-checked={c.way === w} className={`voice-option ${c.way === w ? 'is-on' : ''}`.trim()} onClick={() => chooseMawazo('way', w)}>
                <span className="voice-option__name">{`${c.way === w ? '●' : '○'} ${x.name}`}</span>
                <span className="label label--muted">{x.tab}</span>
                <dl className="voice-option__costs">
                  <dt>{say('projects.voice.cost.time')}</dt>
                  <dd>{x.time}</dd>
                  <dt>{say('projects.voice.cost.disk')}</dt>
                  <dd>{x.disk}</dd>
                  <dt>{say('projects.voice.cost.needs')}</dt>
                  <dd>{x.needs}</dd>
                  <dt>{say('projects.voice.cost.changes')}</dt>
                  <dd>{x.changes}</dd>
                </dl>
              </button>
            )
          })}
        </PackedOptions>
        <p className="research-note">{say('projects.mawazo.way.note')}</p>
      </div>

      <PackedOptions className="voice-subs">
        {training && (
          <Decision box="models" q={say('projects.mawazo.decision.base')}>
            {HF_BASES.filter((b) => b.id.includes('SmolLM2')).map((b) => {
              const big = b.params === '1.7B'
              return (
                <Choice key={b.id} on={c.trainBase === b.id} onPick={() => chooseMawazo('trainBase', b.id)} name={big ? 'SmolLM2-1.7B' : 'SmolLM2-360M'}>
                  {big ? say('projects.voice.base.large', { memory }) : say('projects.voice.base.small')}
                  {big && memory < 16 && <span className="voice-choice__warn">{` ${say('projects.voice.base.tooBig', { memory })}`}</span>}
                </Choice>
              )
            })}
          </Decision>
        )}

        {training && (
          <Decision box="data" q={say('projects.mawazo.decision.jobs')} many>
            <Choice many on onPick={() => {}} name={say('projects.mawazo.jobs.ask')} off={say('projects.mawazo.jobs.always')}>
              {say('projects.mawazo.jobs.ask.about')}
            </Choice>
            <Choice many on={c.searchTerms} onPick={() => chooseMawazo('searchTerms', !c.searchTerms)} name={say('projects.mawazo.jobs.terms')}>
              {say('projects.mawazo.jobs.terms.about')}
            </Choice>
          </Decision>
        )}

        {training && (
          <Decision box="data" q={say('projects.mawazo.decision.valid')}>
            <Choice on={c.valid === '0.15'} onPick={() => chooseMawazo('valid', '0.15')} name={say('projects.mawazo.valid.most')}>
              {say('projects.mawazo.valid.most.about')}
            </Choice>
            <Choice on={c.valid === '0.2'} onPick={() => chooseMawazo('valid', '0.2')} name={say('projects.mawazo.valid.more')}>
              {say('projects.mawazo.valid.more.about')}
            </Choice>
          </Decision>
        )}

        <Decision box="widget" q={say('projects.mawazo.decision.runs')}>
          <Choice on={c.runs === 'here'} onPick={() => chooseMawazo('runs', 'here')} name={say('projects.mawazo.runs.here')}>
            {say('projects.mawazo.runs.here.about')}
          </Choice>
          <Choice on={c.runs === 'web'} onPick={() => chooseMawazo('runs', 'web')} name={say('projects.mawazo.runs.web')}>
            {say('projects.mawazo.runs.web.about')}
          </Choice>
        </Decision>

        {training && (
          <Decision box="share" q={say('projects.mawazo.decision.handIn')}>
            <Choice on={c.handIn === 'fused'} onPick={() => chooseMawazo('handIn', 'fused')} name={say('projects.mawazo.handIn.fused')}>
              {say('projects.mawazo.handIn.fused.about')}
            </Choice>
            <Choice on={c.handIn === 'adapter'} onPick={() => chooseMawazo('handIn', 'adapter')} name={say('projects.mawazo.handIn.adapter')}>
              {say('projects.mawazo.handIn.adapter.about')}
            </Choice>
          </Decision>
        )}
      </PackedOptions>
    </section>
  )
}

/** A step's own view, in place of a tab: the widget's test, or the hand-in. */
export function MawazoView({ step, facts }: { step: Step; facts: MawazoFacts }) {
  if (step.view === 'mawazo-widget') return <WidgetView facts={facts} />
  if (step.view === 'mawazo-handin') return <HandInView facts={facts} />
  return null
}

/** The widget's code, with the model's name in it: what Radhia's widget sends to Ollama. */
const widgetCode = (model: string, terms: boolean) => `// mawazo.js: the widget's calls to the model
const OLLAMA = 'http://localhost:11434/api/chat'
const MODEL = '${model}'

async function ask(messages) {
  const res = await fetch(OLLAMA, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, messages, stream: false }),
  })
  if (!res.ok) throw new Error(\`Ollama: \${res.status}\`)
  return (await res.json()).message.content
}

// the conversation: keep every turn, send them all
const talk = []
export async function chat(text) {
  talk.push({ role: 'user', content: text })
  const reply = await ask(talk)
  talk.push({ role: 'assistant', content: reply })
  return reply
}

// the three directions, once the model offers them: on their own lines or in one
export const directions = (reply) => reply.split(/(?:^|\\s)[1-3]\\.\\s+/).slice(1).map((d) => d.trim()).filter(Boolean)
${
  terms
    ? `
// a direction picked → terms for the website's image search
export async function searchTerms(direction) {
  const reply = await ask([{ role: 'user', content: \`search terms: \${direction}\` }])
  return reply.split(/[,\\n]+/).map((t) => t.replace(/^\\s*\\d+\\.\\s*/, '').trim()).filter(Boolean)
}
`
    : ''
}`

const directionsOf = (reply: string) => reply.split(/(?:^|\s)[1-3]\.\s+/).slice(1).map((d) => d.trim()).filter(Boolean)

/** One call, as the widget makes it, through Variable Machine's way to Ollama (same origin as this page). */
async function askOllama(model: string, messages: { role: string; content: string }[]) {
  const res = await fetch('/ollama/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, messages, stream: false }) })
  const body = (await res.json().catch(() => ({}))) as { message?: { content?: string }; error?: string }
  if (!res.ok || body.error) throw new Error(body.error ?? `ollama: ${res.status}`)
  return body.message?.content ?? ''
}

function WidgetView({ facts }: { facts: MawazoFacts }) {
  const c = useMawazoChoices()
  const [talk, setTalk] = useState<{ role: 'user' | 'assistant'; content: string }[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [terms, setTerms] = useState<{ direction: string; terms: string[] } | null>(null)
  const last = [...talk].reverse().find((m) => m.role === 'assistant')
  const offered = last ? directionsOf(last.content) : []

  const send = async () => {
    const line = text.trim()
    if (!line || busy) return
    const next = [...talk, { role: 'user' as const, content: line }]
    setTalk(next)
    setText('')
    setBusy(true)
    setError('')
    try {
      const reply = await askOllama(facts.model, next)
      setTalk([...next, { role: 'assistant', content: reply }])
      chooseMawazo('tried', facts.model)
    } catch (e) {
      setError((e as Error).message)
    }
    setBusy(false)
  }
  const searchFor = async (direction: string) => {
    setBusy(true)
    setError('')
    try {
      const reply = await askOllama(facts.model, [{ role: 'user', content: `search terms: ${direction}` }])
      setTerms({ direction, terms: reply.split(/[,\n]+/).map((x) => x.replace(/^\s*\d+\.\s*/, '').trim()).filter(Boolean) })
    } catch (e) {
      setError((e as Error).message)
    }
    setBusy(false)
  }

  return (
    <div className="dream-view mawazo-view">
      <p className="research-note">{say('projects.mawazo.widgetView.about', { model: facts.model })}</p>
      <section className="mawazo-try" aria-label={say('projects.mawazo.widgetView.try')}>
        <h3 className="label">{say('projects.mawazo.widgetView.try')}</h3>
        {!facts.ready ? (
          <p className="research-note">{say('projects.mawazo.widgetView.notYet', { model: facts.model })}</p>
        ) : (
          <>
            <ol className="mawazo-talk">
              {talk.map((m, i) => (
                <li key={i} className={`mawazo-talk__turn is-${m.role}`}>
                  <span className="label label--muted">{m.role === 'user' ? say('projects.mawazo.widgetView.you') : facts.model}</span>
                  <span className="mawazo-talk__text">{m.content}</span>
                </li>
              ))}
            </ol>
            {offered.length > 0 && c.searchTerms && (
              <div className="mawazo-directions">
                <span className="label label--muted">{say('projects.mawazo.widgetView.pick')}</span>
                {offered.map((d) => (
                  <button key={d} type="button" className="text-button" disabled={busy} onClick={() => void searchFor(d)}>
                    {d}
                  </button>
                ))}
              </div>
            )}
            {terms && (
              <p className="research-note">
                {say('projects.mawazo.widgetView.terms', { direction: terms.direction })} <strong>{terms.terms.join(' · ')}</strong>
              </p>
            )}
            <form
              className="mawazo-try__form"
              onSubmit={(e) => {
                e.preventDefault()
                void send()
              }}
            >
              <input type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder={say('projects.mawazo.widgetView.placeholder')} disabled={busy} aria-label={say('projects.mawazo.widgetView.placeholder')} />
              <button type="submit" className="text-button" disabled={busy || !text.trim()}>
                {busy ? say('projects.mawazo.widgetView.waiting') : say('projects.mawazo.widgetView.send')}
              </button>
              {talk.length > 0 && (
                <button type="button" className="text-button" disabled={busy} onClick={() => (setTalk([]), setTerms(null), setError(''))}>
                  {say('projects.mawazo.widgetView.again')}
                </button>
              )}
            </form>
            {error && <p className="voice-choice__warn">{error}</p>}
          </>
        )}
      </section>
      <section aria-label={say('projects.mawazo.widgetView.code')}>
        <h3 className="label">{say('projects.mawazo.widgetView.code')}</h3>
        <pre className="mawazo-code">{widgetCode(facts.model, c.searchTerms)}</pre>
        <p className="research-note">{c.runs === 'here' ? say('projects.mawazo.widgetView.here') : say('projects.mawazo.widgetView.web')}</p>
        {c.runs === 'web' && <pre className="mawazo-code">{'launchctl setenv OLLAMA_ORIGINS "https://<your site>"'}</pre>}
      </section>
    </div>
  )
}

/** The Modelfile the hand-in carries: export's, with FROM pointing at the unzipped folder beside it. */
function useHandInModelfile(facts: MawazoFacts) {
  const [text, setText] = useState<string | null>(null)
  const path = `modelfiles/${facts.model}.Modelfile`
  const load = useCallback(() => void readFile(path).then(setText), [path])
  useEffect(load, [load])
  useHelperEvent('workspace.changed', useCallback((e) => e.path === path && load(), [path, load]))
  if (text == null) return null
  return facts.adapter ? text.replace(/^FROM .*$/m, `FROM ./${facts.adapter}`) : text
}

function HandInView({ facts }: { facts: MawazoFacts }) {
  const c = useMawazoChoices()
  const modelfile = useHandInModelfile(facts)
  const steer = facts.way === 'steer'
  const save = () => {
    if (!modelfile) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([modelfile], { type: 'text/plain' }))
    a.download = 'Modelfile'
    a.click()
    URL.revokeObjectURL(a.href)
    chooseMawazo('handed', facts.model)
  }
  const grader = steer
    ? ['ollama pull smollm2:360m', `ollama create ${facts.model} -f Modelfile`, `ollama run ${facts.model} "I want to make something about my grandmother's kitchen but I don't know what."`]
    : c.handIn === 'fused'
      ? [`unzip ${facts.zip}`, `ollama create ${facts.model} -q int8 -f Modelfile`, `ollama run ${facts.model} "I want to make something about my grandmother's kitchen but I don't know what."`]
      : [`unzip ${facts.zip}`, `export ${facts.adapter} --name ${facts.model}`]

  return (
    <div className="dream-view mawazo-view">
      {!steer && (
        <section>
          <h3 className="label">{say('projects.mawazo.handInView.zip')}</h3>
          <p className="research-note">{facts.zipped ? say('projects.mawazo.handInView.zipped', { zip: `workspace/shared/${facts.zip}` }) : say('projects.mawazo.handInView.zipFirst')}</p>
        </section>
      )}
      {(steer || c.handIn === 'fused') && (
        <section>
          <h3 className="label">{say('projects.mawazo.handInView.modelfile')}</h3>
          {modelfile == null ? (
            <p className="research-note">{say('projects.mawazo.handInView.noModelfile', { model: facts.model })}</p>
          ) : (
            <>
              <pre className="mawazo-code">{modelfile}</pre>
              <p className="research-note">{steer ? say('projects.mawazo.handInView.steerAbout') : say('projects.mawazo.handInView.fromAbout', { folder: facts.adapter ?? '' })}</p>
              <button type="button" className="text-button" onClick={save}>
                {c.handed === facts.model ? say('projects.mawazo.handInView.savedAgain') : say('projects.mawazo.handInView.save')}
              </button>
            </>
          )}
        </section>
      )}
      {!steer && <p className="research-note">{say('projects.mawazo.handInView.rows')}</p>}
      <section>
        <h3 className="label">{steer || c.handIn === 'fused' ? say('projects.mawazo.handInView.grader') : say('projects.mawazo.handInView.graderVm')}</h3>
        <pre className="mawazo-code">{grader.join('\n')}</pre>
      </section>
    </div>
  )
}
