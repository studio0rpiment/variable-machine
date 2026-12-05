import { useState } from 'react'
import { useHelperState } from '../hooks/useHelper'
import { runCommand } from '../lib/helper'
import { say } from '../text/say'
import type { OfflineItem } from './ProjectsPanel'

/**
 * Everything a project needs from the internet, for the decisions made:
 * each thing, whether it is here, and one button that gets the rest in
 * order (each item's command is its title, and shows in the terminal as it
 * runs). Once all are here, the project runs
 * without the internet. `note` says what still needs it by nature.
 */
export default function OfflineBox({ items, note }: { items: OfflineItem[]; note?: string }) {
  const { status } = useHelperState()
  const [busy, setBusy] = useState('')
  const missing = items.filter((i) => !i.here)
  const offline = status?.online === false
  const run = async () => {
    for (const i of missing) {
      setBusy(i.line)
      if (!(await runCommand(i.line))) break
    }
    setBusy('')
  }
  return (
    <section className="offline-box" aria-label={say('projects.offline.label')}>
      <p className="label">{say('projects.offline.title')}</p>
      <p className="research-note">
        {missing.length ? say('projects.offline.missing', { n: missing.length, of: items.length }) : say('projects.offline.ready')}
        {note ? ` ${note}` : ''}
      </p>
      <ul className="offline-box__items">
        {items.map((i) => (
          <li key={i.line} className={i.here ? 'is-here' : ''} title={i.line}>
            <span aria-hidden="true">{i.here ? '●' : '○'}</span> {i.name}
          </li>
        ))}
      </ul>
      {missing.length > 0 && (
        <button type="button" className="text-button" disabled={!!busy || offline} onClick={run}>
          {busy ? say('projects.offline.getting') : offline ? say('projects.offline.noInternet') : say('projects.offline.get')}
        </button>
      )}
    </section>
  )
}
