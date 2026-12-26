import { useEffect, useState } from 'react'
import { joinWords } from '@shared/quote'
import { runCommand } from '../lib/helper'
import { chooseSound, chooseSounds, useSoundChoices } from '../lib/soundChoices'
import { useHelperState } from '../hooks/useHelper'
import { rich, say } from '../text/say'
import CommandPreview from './CommandPreview'
import Loading from './Loading'
import { ClipButton, clock, type Size, type SoundFacts, type SoundSet } from './SoundMode'

/**
 * The sound style on the student's own recordings: bring in one song or many,
 * say what each is, and train one adapter on all of them, or on those chosen.
 * The set is workspace/sounds/<name>/, made by `sound add`.
 */

const NAME = /^[a-z0-9][a-z0-9-]{0,63}$/
const AUDIO = /\.(wav|aiff?|flac|mp3|m4a)$/i

/** One command at a time, and whether the last one failed. */
function useRun() {
  const [busy, setBusy] = useState('')
  const [failed, setFailed] = useState(false)
  const run = async (line: string) => {
    setBusy(line)
    setFailed(false)
    const ok = await runCommand(line)
    setFailed(!ok)
    setBusy('')
    return ok
  }
  return { busy, failed, run }
}

/** Which recordings the page is about: the example, a set of your own, or a new one. */
export function SetChoice({ facts }: { facts: SoundFacts }) {
  return (
    <div role="radiogroup" className="sound-keep" aria-label={say('projects.sound.own.which')}>
      {facts.sets.map((s) => (
        <button key={s.id} type="button" role="radio" aria-checked={s.id === facts.chosen} className="sound-keep__way" onClick={() => chooseSounds({ in: s.id, songs: [] })}>
          {s.id === facts.chosen ? '●' : '○'} {s.name}
        </button>
      ))}
    </div>
  )
}

/** Step 1: the recordings, chosen on this page or read from a folder. */
export function Songs({ set }: { set?: SoundSet }) {
  const { busy, failed, run } = useRun()
  const [typed, setTyped] = useState('my-songs')
  const [folder, setFolder] = useState('')
  const [note, setNote] = useState('')
  const name = set?.folder ?? typed
  const songs = set?.songs ?? []
  const good = NAME.test(name) && !name.endsWith('-made')
  const added = (ok: boolean) => ok && chooseSounds({ in: name, songs: [] })

  const upload = async (list: FileList | null) => {
    const files = [...(list ?? [])].filter((f) => AUDIO.test(f.name))
    if (!files.length) return setNote(say('projects.sound.own.notAudio'))
    const paths: string[] = []
    for (const [i, f] of files.entries()) {
      setNote(say('projects.sound.own.copying', { n: i + 1, of: files.length, name: f.name }))
      const clean = f.name.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\w.-]+/g, '-').replace(/^[.-]+/, '')
      const res = await fetch(`/api/workspace/upload?name=${encodeURIComponent(clean)}&recording=1`, { method: 'POST', body: f }).catch(() => null)
      if (!res?.ok) return setNote(say('projects.sound.own.notCopied', { name: f.name }))
      paths.push(`uploads/recordings/${clean}`)
    }
    setNote('')
    added(await run(joinWords(['sound', 'add', name, ...new Set(paths)])))
  }
  const line = joinWords(['sound', 'add', name, folder.trim() || '<folder>'])

  return (
    <div className="dream-view sound-view">
      <p className="sound-text">{rich('projects.sound.own.about')}</p>
      <p className="sound-text">{say('projects.sound.own.rights')}</p>
      {!set && (
        <label className="field sound-own__name">
          <span className="label label--muted">{say('projects.sound.own.name')}</span>
          <input type="text" value={typed} spellCheck={false} maxLength={40} onChange={(e) => setTyped(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, '-'))} />
        </label>
      )}
      {songs.length > 0 && (
        <ul className="sound-songs">
          {songs.map((s) => {
            const out = joinWords(['sound', 'remove', name, s.id])
            return (
              <li key={s.id}>
                <ClipButton path={`sounds/${name}/${s.file}`} group="songs" label={s.name} name={s.name} heard="songs" />
                <span className="label label--muted">{clock(Math.round(s.seconds))}</span>
                <button type="button" className="text-button" disabled={!!busy} title={out} aria-label={say('projects.sound.own.removeLabel', { name: s.name })} onClick={() => void run(out)}>
                  {say('projects.sound.own.remove')}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <label className={`text-button sound-next ${good && !busy ? '' : 'is-off'}`.trim()}>
        {songs.length ? say('projects.sound.own.more') : say('projects.sound.own.choose')}
        <input
          type="file"
          accept="audio/*,.wav,.aif,.aiff,.flac,.mp3,.m4a"
          multiple
          disabled={!good || !!busy}
          className="sound-file"
          onChange={(e) => {
            void upload(e.target.files)
            e.target.value = ''
          }}
        />
      </label>
      {note && <p className="sound-text">{note}</p>}
      <label className="field sound-own__name">
        <span className="label label--muted">{say('projects.sound.own.folder')}</span>
        <input type="text" value={folder} spellCheck={false} placeholder="/Volumes/My Drive/songs" onChange={(e) => setFolder(e.target.value)} />
      </label>
      {folder.trim() && <CommandPreview command={line} onRun={() => void run(line).then(added)} disabled={!good || !!busy} running={busy === line} label={say('projects.step.run')} />}
      {busy && <Loading label={say('projects.step.running', { command: busy.split(' ').slice(0, 3).join(' ') })} />}
      {failed && <p className="voice-choice__warn">{say('projects.sound.try.failed')}</p>}
    </div>
  )
}

/** Step 2: what each song is, in words. */
export function Words({ set }: { set?: SoundSet }) {
  if (!set?.songs?.length) return <p className="research-note sound-text">{say('projects.sound.own.first')}</p>
  return (
    <div className="dream-view sound-view">
      <p className="sound-text">{rich('projects.sound.own.words')}</p>
      <p className="sound-text">{say('projects.sound.own.wordsHow')}</p>
      <div className="sound-words">
        {set.songs.map((s) => (
          <SongWords key={s.id} set={set.folder} id={s.id} name={s.name} words={s.words} />
        ))}
      </div>
    </div>
  )
}

function SongWords({ set, id, name, words }: { set: string; id: string; name: string; words: string }) {
  const { busy, run } = useRun()
  const [text, setText] = useState(words)
  useEffect(() => setText(words), [words])
  const line = joinWords(['sound', 'describe', set, id, text.trim()])
  const changed = text.trim() !== words
  const save = () => changed && !busy && void run(line)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <label className="field">
        <span>{name}</span>
        <input type="text" value={text} maxLength={280} placeholder={say('projects.sound.own.wordsExample')} onChange={(e) => setText(e.target.value)} />
      </label>
      {changed && <CommandPreview command={line} onRun={save} disabled={!!busy} running={!!busy} label={say('projects.sound.own.save')} />}
    </form>
  )
}

/** What the base model adds to the download, in GB, and without the finished model, all of it. */
const TRAIN_GB: Record<Size, [more: string, all: string]> = { small: ['0.9', '2.8'], medium: ['2.9', '9.8'] }
/** Seconds a step, and memory in GB, measured on an M1 Pro with 32 GB. */
const PACE: Record<Size, number> = { small: 0.56, medium: 2 }
const MEMORY: Record<Size, string> = { small: '5.5', medium: '8.9' }
const STEPS = [500, 1000, 1500, 2000, 3000]

/** Step 3: the songs to train on, the model's size and the steps, and the adapters made so far. */
export function Train({ set, facts }: { set?: SoundSet; facts: SoundFacts }) {
  const c = useSoundChoices()
  const { status } = useHelperState()
  const { busy, failed, run } = useRun()
  const songs = set?.songs ?? []
  if (!set || !songs.length) return <p className="research-note sound-text">{say('projects.sound.own.first')}</p>
  // the ones left out are kept, so a song added later is trained on too
  const chosen = songs.filter((s) => !c.songs.includes(s.id))
  const size = c.size
  const here = facts.training.includes(size)
  const minutes = Math.round((PACE[size] * c.trainSteps) / 60) + 1
  const get = joinWords(['sound', 'get', size, '--training'])
  const line = joinWords(['sound', 'train', set.folder, '--size', size, ...(chosen.length < songs.length ? ['--songs', chosen.map((s) => s.id).join(',')] : []), '--steps', String(c.trainSteps)])
  const adapters = set.models.filter((m) => m.adapter)
  const total = chosen.reduce((n, s) => n + s.seconds, 0)
  const unsaid = chosen.filter((s) => !s.words).length
  const memory = status?.memoryGB
  return (
    <div className="dream-view sound-view">
      <p className="sound-text">{rich('projects.sound.own.train')}</p>
      <section>
        <h3 className="label">{say('projects.sound.own.whichSongs')}</h3>
        <div className="sound-keep is-column">
          {songs.map((s) => {
            const on = chosen.includes(s)
            return (
              <button key={s.id} type="button" role="checkbox" aria-checked={on} className="sound-keep__way" onClick={() => chooseSound('songs', on ? [...c.songs, s.id] : c.songs.filter((x) => x !== s.id))}>
                {on ? '■' : '□'} {s.name} · {clock(Math.round(s.seconds))}
              </button>
            )
          })}
        </div>
        <p className="sound-text">{chosen.length ? say('projects.sound.own.total', { songs: chosen.length, length: clock(Math.round(total)) }) : say('projects.sound.own.noneChosen')}</p>
        {total > 0 && total < 300 && <p className="sound-text">{say('projects.sound.own.few')}</p>}
        {unsaid > 0 && <p className="sound-text">{say('projects.sound.own.unsaid', { n: unsaid })}</p>}
      </section>
      <section>
        <h3 className="label">{say('projects.sound.own.size')}</h3>
        <div role="radiogroup" className="sound-keep is-column" aria-label={say('projects.sound.own.size')}>
          {(['small', 'medium'] as const).map((s) => (
            <button key={s} type="button" role="radio" aria-checked={s === size} className="sound-keep__way" onClick={() => chooseSound('size', s)}>
              {s === size ? '●' : '○'} {s === 'small' ? say('projects.sound.sizes.small') : say('projects.sound.sizes.medium')}: {say('projects.sound.own.sizeLine', { gb: MEMORY[s], minutes: Math.round((PACE[s] * 1000) / 60) + 1 })}
            </button>
          ))}
        </div>
        {size === 'medium' && memory !== undefined && memory < 32 && <p className="sound-text voice-choice__warn">{say('projects.sound.own.memory', { memory })}</p>}
      </section>
      <section>
        <h3 className="label">{say('projects.sound.own.steps')}</h3>
        <div role="radiogroup" className="sound-keep" aria-label={say('projects.sound.own.steps')}>
          {STEPS.map((n) => (
            <button key={n} type="button" role="radio" aria-checked={n === c.trainSteps} className="sound-keep__way" onClick={() => chooseSound('trainSteps', n)}>
              {n === c.trainSteps ? '●' : '○'} {n.toLocaleString('en-US')}
            </button>
          ))}
        </div>
        <p className="sound-text">{say('projects.sound.own.stepsAbout')}</p>
      </section>
      {!here && (
        <>
          <p className="sound-text">{rich('projects.sound.own.needs', { size, gb: TRAIN_GB[size][facts.sizes.includes(size) ? 0 : 1] })}</p>
          <CommandPreview command={get} onRun={() => void run(get)} disabled={!!busy} running={busy === get} label={say('projects.step.run')} />
        </>
      )}
      <p className="sound-text">{say('projects.sound.own.time', { minutes })}</p>
      <CommandPreview command={line} onRun={() => void run(line)} disabled={!here || !chosen.length || !!busy} running={busy === line} label={say('projects.sound.own.go')} />
      {busy === line && <Loading label={say('projects.sound.own.training')} about={minutes * 60} />}
      {failed && <p className="voice-choice__warn">{say('projects.sound.own.failed')}</p>}
      {adapters.length > 0 && (
        <section>
          <h3 className="label">{say('projects.sound.own.adapters')}</h3>
          <div className="sound-scroll">
            <table className="sound-table is-own">
              <thead>
                <tr>
                  {[say('projects.sound.table.model'), say('projects.sound.table.on'), say('projects.sound.table.training')].map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {adapters.map((m) => (
                  <tr key={m.id}>
                    <th scope="row">{m.name}</th>
                    <td>{m.trainedOn}</td>
                    <td>{say('projects.sound.table.trainingLine', { clips: m.clips ?? 0, steps: (m.steps ?? 0).toLocaleString('en-US'), minutes: m.minutes ?? 0 })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
