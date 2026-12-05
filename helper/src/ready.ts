import fs from 'node:fs/promises'
import path from 'node:path'
import { WORKSPACE } from './config.ts'
import { broadcast, print } from './hub.ts'
import { spawnStreamed } from './run.ts'
import { EXTRAS, probeNetwork, status } from './status.ts'
import { HF_BASES } from './shared/library.ts'
import { PY_ENV, UV } from './shared/recipes.ts'

/**
 * Getting ready ahead of time, so a project can then run without the internet.
 * `model get <base>` downloads a training base into workspace/hf, as the first
 * `train` would; `python get <extra>…` installs a project's Python packages
 * into python/.venv, as its first command would. Both run the same code the
 * first use runs, so nothing is fetched twice.
 */

const offline = () => status.online === false && print('offline: this needs the internet; connect and run it again')

/** `model get <hf id>`: a training base, with the files mlx-lm reads, into workspace/hf. */
export async function getBase(id: string): Promise<boolean> {
  const base = HF_BASES.find((b) => b.id === id)!
  if (status.downloaded?.includes(base.id)) return print(`${base.id} is here already (workspace/hf)`), true
  if (offline()) return false
  print(`downloading ${base.id} (${base.params}, ${base.license}) into workspace/hf, as the first train would`)
  // Hugging Face shows no progress outside a real terminal: count what has arrived instead
  const blobs = path.join(WORKSPACE, 'hf', 'hub', `models--${base.id.replace('/', '--')}`, 'blobs')
  const count = setInterval(async () => {
    const files = await fs.readdir(blobs).catch(() => [] as string[])
    const sizes = await Promise.all(files.map((f) => fs.stat(path.join(blobs, f)).then((x) => x.size, () => 0)))
    broadcast({ type: 'terminal.output', text: `\r  ${Math.round(sizes.reduce((a, b) => a + b, 0) / 2 ** 20)} MB so far` })
  }, 2000)
  const ok = await spawnStreamed(UV[0], [...UV.slice(1), 'python', '-c', `from mlx_lm.utils import _download; _download(${JSON.stringify(base.id)})`], PY_ENV)
  clearInterval(count)
  broadcast({ type: 'terminal.output', text: '\r\n' })
  await probeNetwork()
  print(ok ? `${base.id}: here, for training offline` : `${base.id}: the download stopped; run it again to finish`)
  return ok
}

/** `python get <extra>…`: install a project's Python packages now, rather than on its first command. */
export async function pythonCommand(args: string[]): Promise<boolean> {
  const [sub, ...extras] = args
  if (sub !== 'get' || !extras.length || extras.some((e) => !(e in EXTRAS))) return print(`usage: python get <${Object.keys(EXTRAS).join('|')}>…`), false
  if (extras.every((e) => status.extras?.includes(e))) return print(`the ${extras.join(' and ')} packages are installed already (python/.venv)`), true
  if (offline()) return false
  print(`installing the ${extras.join(' and ')} packages into python/.venv, as their first command would`)
  const ok = await spawnStreamed(UV[0], [...UV.slice(1), ...extras.flatMap((e) => ['--extra', e]), 'python', '-c', 'pass'], PY_ENV)
  await probeNetwork()
  print(ok ? `the ${extras.join(' and ')} packages: installed` : 'the install stopped; run it again to finish')
  return ok
}
