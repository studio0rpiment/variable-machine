import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { WORKSPACE } from './config.ts'
import { broadcast, print } from './hub.ts'
import { spawnStreamed } from './run.ts'
import { BIG_MODELS, ENCODER_MODELS, KINDS, SEE_MODELS, TOOL_MODELS, TRACKER_MODELS, encoderModel, seeModelfile, toolModel, trackerModel, type BigModel, type EncoderModel, type SeeModel, type ToolModel, type TrackerModel } from './shared/kinds.ts'
import { ollamaCommand } from './ollamaCommands.ts'
import { getBase } from './ready.ts'
import { HF_BASES } from './shared/library.ts'

/**
 * `model get <name>`: download a ready-made tool model (shared/kinds.ts) into
 * workspace/tools/<name>/ with curl, one file at a time, so every download is
 * a command you can read. A manifest records where it came from and its
 * license. `model list` shows what is here; `trash tools/<name>` removes one.
 *
 * A model that sees (SEE_MODELS) is fetched the same way, as its two GGUF
 * files, and then made into an Ollama model with `ollama create`, because
 * it isn't in Ollama's library to pull.
 */

const dir = (t: { name: string }) => path.join(WORKSPACE, 'tools', t.name)
const exists = (p: string) => fs.access(p).then(() => true, () => false)

export async function toolPresent(t: ToolModel) {
  for (const f of t.files) if (!(await exists(path.join(dir(t), f)))) return false
  return exists(path.join(dir(t), 'manifest.json'))
}

/** The size a server says a file is, following redirects; undefined when it won't say. */
async function sizeOf(url: string): Promise<number | undefined> {
  try {
    const n = Number((await fetch(url, { method: 'HEAD', redirect: 'follow' })).headers.get('content-length'))
    return n > 0 ? n : undefined
  } catch {
    return undefined
  }
}

/**
 * curl a file to <dest>.part, telling the page how far it has got (the .part
 * file's size, four times a second), so a download can show bytes, speed and
 * time left rather than only curl's bar in the terminal.
 */
async function curl(name: string, url: string, dest: string): Promise<boolean> {
  const file = path.basename(dest)
  const total = await sizeOf(url)
  const part = `${dest}.part`
  const tell = async (done?: boolean) => {
    const completed = await fs.stat(part).then((s) => s.size, () => (done ? (total ?? 0) : 0))
    broadcast({ type: 'download.progress', name, file, completed, total, done })
  }
  void tell()
  const timer = setInterval(() => void tell(), 250)
  const ok = await spawnStreamed('curl', ['-fL', '--progress-bar', '--create-dirs', '-o', part, url])
  clearInterval(timer)
  await tell(true)
  return ok
}

async function hubLicense(repo: string): Promise<string | null> {
  try {
    const j = (await (await fetch(`https://huggingface.co/api/models/${repo}`)).json()) as { cardData?: { license?: string } }
    return j.cardData?.license ?? null
  } catch {
    return null
  }
}

/** Fetch a repo's files into workspace/tools/<name>/, skipping any already there. */
async function fetchFiles(t: { name: string; repo: string }, files: string[]): Promise<boolean> {
  for (const f of files) {
    const dest = path.join(dir(t), f)
    if (await exists(dest)) continue
    const rel = path.relative(path.dirname(WORKSPACE), dest)
    const url = `https://huggingface.co/${t.repo}/resolve/main/${f}`
    // curl writes to .part and the file is renamed only once complete, so a stopped download never looks finished
    print(`▸ curl -fL --create-dirs -o ${rel}.part ${url}`)
    const ok = await curl(t.name, url, dest)
    if (!ok) {
      print(`  ${f} didn't download; run model get ${t.name} again to carry on`)
      return false
    }
    await fs.rename(`${dest}.part`, dest)
  }
  return true
}

async function get(t: ToolModel): Promise<boolean> {
  if (await toolPresent(t)) {
    print(`  already here: workspace/tools/${t.name}`)
    return true
  }
  print(`  ${t.name}: ${t.repo} · ${t.license} · about ${t.mb} MB · ${KINDS[t.kind].id} (${KINDS[t.kind].what})`)
  if (!(await fetchFiles(t, t.files))) return false
  const declared = await hubLicense(t.repo)
  const manifest = {
    name: t.name,
    kind: 'tool-model',
    modelKind: t.kind,
    task: t.task,
    created: new Date().toISOString(),
    license: declared ?? t.license,
    licenseChecked: !!declared,
    inputs: t.files.map((f) => `https://huggingface.co/${t.repo}/resolve/main/${f}`),
    command: `model get ${t.name}`,
    runsIn: 'the page (onnxruntime-web)',
    needs: t.needs,
  }
  await fs.writeFile(path.join(dir(t), 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  print(`  ◂ workspace/tools/${t.name} · license ${manifest.license}${declared ? ' (read from Hugging Face)' : ' (expected; Hugging Face did not say)'}`)
  broadcast({ type: 'workspace.changed', path: `tools/${t.name}/manifest.json`, kind: 'add' })
  return true
}

export const seePresent = (s: SeeModel) => exists(path.join(dir(s), 'manifest.json'))

/**
 * A model that sees: its language model and projector GGUFs into
 * workspace/tools/<name>/, a Modelfile naming both, and `ollama create`.
 */
async function getSee(s: SeeModel): Promise<boolean> {
  print(`  ${s.name}: ${s.repo} · ${s.license} · about ${s.mb} MB · ${KINDS.sees.id} (${KINDS.sees.what}) · trains from ${s.hf}`)
  if (!(await fetchFiles(s, [s.gguf, s.mmproj]))) return false
  const declared = await hubLicense(s.repo)
  const license = declared === 'apache-2.0' ? 'Apache 2.0' : (declared ?? s.license)
  const modelfile = `workspace/modelfiles/${s.name}.Modelfile`
  print(`▸ write ${modelfile}   (two FROM lines: the language model, then the projector that turns a picture into its tokens)`)
  await fs.mkdir(path.join(WORKSPACE, 'modelfiles'), { recursive: true })
  await fs.writeFile(
    path.join(WORKSPACE, 'modelfiles', `${s.name}.Modelfile`),
    seeModelfile({ gguf: `../tools/${s.name}/${s.gguf}`, mmproj: `../tools/${s.name}/${s.mmproj}`, license, note: `${s.hf}, as ${s.repo}: made by Variable Machine (model get ${s.name})` }),
  )
  print(`▸ ollama create ${s.tag} -f ${modelfile}`)
  if (!(await ollamaCommand(['create', s.tag, '-f', modelfile]))) return false
  const manifest = {
    name: s.name,
    kind: 'tool-model',
    modelKind: s.kind,
    created: new Date().toISOString(),
    license,
    licenseChecked: !!declared,
    inputs: [s.gguf, s.mmproj].map((f) => `https://huggingface.co/${s.repo}/resolve/main/${f}`),
    command: [`model get ${s.name}`, `ollama create ${s.tag} -f ${modelfile}`],
    runsIn: 'Ollama',
    ollama: s.tag,
    hf: s.hf,
  }
  await fs.writeFile(path.join(dir(s), 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  print(`  ◂ ${s.tag} in Ollama · workspace/tools/${s.name} · license ${license}${declared ? ' (read from Hugging Face)' : ' (expected; Hugging Face did not say)'}`)
  broadcast({ type: 'workspace.changed', path: `tools/${s.name}/manifest.json`, kind: 'add' })
  return true
}

export const bigPresent = (b: BigModel) => exists(path.join(dir(b), 'manifest.json'))

/**
 * A language model too big for Ollama's library as one file (BIG_MODELS): its
 * parts into workspace/tools/<name>/gguf/, under the names of a split GGUF,
 * `ollama create` from that folder, then the parts deleted, since Ollama keeps
 * its own copy. Only on a Mac with the memory it needs.
 */
async function getBig(b: BigModel): Promise<boolean> {
  if (await bigPresent(b)) return print(`  already here: ${b.tag} in Ollama`), true
  const gb = Math.round(os.totalmem() / 2 ** 30)
  if (gb < b.memoryGB) {
    print(`  ${b.name} needs a Mac with ${b.memoryGB} GB of memory or more; this one has ${gb} GB, so it isn't downloaded`)
    return false
  }
  print(`  ${b.name}: ${b.repo} · ${b.license} · about ${b.gb} GB · ${KINDS[b.kind].id} (${KINDS[b.kind].what}) · needs ${b.memoryGB} GB of memory`)
  const folder = path.join(dir(b), 'gguf')
  const missing = []
  for (const p of b.parts) if (!(await exists(path.join(folder, p.as)))) missing.push(p)
  if (missing.length) {
    // Ollama copies the parts into its own folder, so on the same disk it needs the space twice for a moment
    await fs.mkdir(folder, { recursive: true })
    const free = await fs.statfs(folder).then((s) => s.bavail * s.bsize, () => Infinity)
    const need = b.gb * 1e9 * 1.05
    if (free < need) {
      print(`  ${b.name} needs about ${b.gb} GB and the disk it goes on has ${(free / 1e9).toFixed(1)} GB free; make room, or choose a models folder on a bigger drive (models folder <path>)`)
      return false
    }
  }
  for (const p of missing) {
    const dest = path.join(folder, p.as)
    const url = `https://huggingface.co/${b.repo}/resolve/main/${p.file}`
    print(`▸ curl -fL --create-dirs -o ${path.relative(path.dirname(WORKSPACE), dest)}.part ${url}`)
    if (!(await curl(b.name, url, dest))) {
      print(`  ${p.file} didn't download; run model get ${b.name} again to carry on`)
      return false
    }
    await fs.rename(`${dest}.part`, dest)
  }
  const declared = await hubLicense(b.repo)
  const license = declared === 'apache-2.0' ? 'Apache 2.0' : (declared ?? b.license)
  // The Modelfile sits beside the parts' folder, and Ollama is given its real path: a FROM that climbs
  // out of the Modelfile's folder (as ../tools does when tools is a link to a models folder) is refused.
  const modelfile = `workspace/tools/${b.name}/Modelfile`
  print(`▸ write ${modelfile}   (FROM ./gguf, the folder: Ollama reads a split GGUF's parts together)`)
  await fs.writeFile(path.join(dir(b), 'Modelfile'), `# ${b.repo}: made by Variable Machine (model get ${b.name})\nFROM ./gguf\nLICENSE """${license}"""\n`)
  print(`▸ ollama create ${b.tag} -f ${modelfile}`)
  // straight to ollama, not through the ollama command, which keeps -f inside workspace/ as the link resolves
  if (!(await spawnStreamed('ollama', ['create', b.tag, '-f', await fs.realpath(path.join(dir(b), 'Modelfile'))]))) return false
  broadcast({ type: 'ollama.changed', model: b.tag, change: 'created' })
  print(`▸ delete workspace/tools/${b.name}/gguf   (${b.gb} GB: Ollama has its own copy now)`)
  await fs.rm(folder, { recursive: true, force: true })
  const manifest = {
    name: b.name,
    kind: 'tool-model',
    modelKind: b.kind,
    created: new Date().toISOString(),
    license,
    licenseChecked: !!declared,
    inputs: b.parts.map((p) => `https://huggingface.co/${b.repo}/resolve/main/${p.file}`),
    command: [`model get ${b.name}`, `ollama create ${b.tag} -f ${modelfile}`],
    runsIn: 'Ollama',
    ollama: b.tag,
    memoryGB: b.memoryGB,
  }
  await fs.writeFile(path.join(dir(b), 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  print(`  ◂ ${b.tag} in Ollama · license ${license}${declared ? ' (read from Hugging Face)' : ' (expected; Hugging Face did not say)'}`)
  broadcast({ type: 'workspace.changed', path: `tools/${b.name}/manifest.json`, kind: 'add' })
  return true
}

export const trackerPresent = (t: TrackerModel) => exists(path.join(dir(t), 'manifest.json'))

/** A tracker for the gesture tab: its one .task file from MediaPipe's model store. */
async function getTracker(t: TrackerModel): Promise<boolean> {
  if (await trackerPresent(t)) return print(`  already here: workspace/tools/${t.name}`), true
  print(`  ${t.name}: ${t.file} · ${t.license} · about ${t.mb} MB · ${KINDS.moves.id} (${KINDS.moves.what})`)
  const dest = path.join(dir(t), t.file)
  print(`▸ curl -fL --create-dirs -o ${path.relative(path.dirname(WORKSPACE), dest)}.part ${t.url}`)
  if (!(await curl(t.name, t.url, dest))) {
    print(`  ${t.file} didn't download; run model get ${t.name} again`)
    return false
  }
  await fs.rename(`${dest}.part`, dest)
  const manifest = {
    name: t.name,
    kind: 'tool-model',
    modelKind: t.kind,
    created: new Date().toISOString(),
    // Google's model store has no license field to read; this is the model card's
    license: `${t.license} (as its MediaPipe model card states)`,
    licenseChecked: false,
    inputs: [t.url],
    command: `model get ${t.name}`,
    runsIn: 'the page (MediaPipe Tasks Vision)',
  }
  await fs.writeFile(path.join(dir(t), 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  print(`  ◂ workspace/tools/${t.name} · ${manifest.license}`)
  broadcast({ type: 'workspace.changed', path: `tools/${t.name}/manifest.json`, kind: 'add' })
  return true
}

export const encoderPresent = async (e: EncoderModel) => (await exists(path.join(dir(e), 'manifest.json'))) && (await Promise.all(e.files.map((f) => exists(path.join(dir(e), f))))).every(Boolean)

/** A picture encoder: SigLIP for image moods (ONNX, onnxruntime, mood.py), or Kandinsky 2.2 for the latent image (torch, latent.py). */
async function getEncoder(e: EncoderModel): Promise<boolean> {
  if (await encoderPresent(e)) return print(`  already here: workspace/tools/${e.name}`), true
  print(`  ${e.name}: ${e.repos ? Object.values(e.repos).join(' and ') : `${e.repo} (from ${e.original})`} · ${e.license} · about ${e.mb} MB · ${e.runsIn ?? `${KINDS[e.kind].id} (${KINDS[e.kind].what})`}`)
  if (e.repos) {
    // files from more than one repo: each file's first folder names its repo
    const need = e.mb * 1e6 * 1.1
    const free = await fs.statfs(path.join(WORKSPACE, 'tools')).then((s) => s.bavail * s.bsize, () => Infinity)
    if (free < need && !(await Promise.all(e.files.map((f) => exists(path.join(dir(e), f))))).every(Boolean)) {
      print(`  ${e.name} needs about ${(e.mb / 1000).toFixed(1)} GB and the workspace's disk has ${(free / 1e9).toFixed(1)} GB free; make room, or run Variable Machine from a bigger drive`)
      return false
    }
    for (const [top, repo] of Object.entries(e.repos))
      if (!(await fetchFiles({ name: path.join(e.name, top), repo }, e.files.filter((f) => f.startsWith(`${top}/`)).map((f) => f.slice(top.length + 1))))) return false
  } else if (!(await fetchFiles(e, e.files))) return false
  const declared = e.repos ? ((await Promise.all(Object.values(e.repos).map(hubLicense))).every((l) => l === 'apache-2.0') ? 'apache-2.0' : null) : ((await hubLicense(e.original)) ?? (await hubLicense(e.repo)))
  const license = declared === 'apache-2.0' ? 'Apache 2.0' : declared === 'mit' ? 'MIT' : (declared ?? e.license)
  const manifest = {
    name: e.name,
    kind: 'tool-model',
    modelKind: e.kind,
    created: new Date().toISOString(),
    license,
    licenseChecked: !!declared,
    inputs: e.files.map((f) => (e.repos ? `https://huggingface.co/${e.repos[f.split('/')[0]]}/resolve/main/${f.slice(f.indexOf('/') + 1)}` : `https://huggingface.co/${e.repo}/resolve/main/${f}`)),
    command: `model get ${e.name}`,
    runsIn: e.runsIn ?? 'python (onnxruntime), in the mood extra',
    original: e.original,
  }
  await fs.writeFile(path.join(dir(e), 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
  print(`  ◂ workspace/tools/${e.name} · license ${license}${declared ? ` (read from Hugging Face, ${e.original})` : ' (expected; Hugging Face did not say)'}`)
  broadcast({ type: 'workspace.changed', path: `tools/${e.name}/manifest.json`, kind: 'add' })
  return true
}

/**
 * The tools folder can be shared by every copy on this Mac (models folder), so
 * two copies could download the same model into the same files at once. A
 * download holds workspace/tools/<name>/.downloading, with its process id,
 * while it runs; another copy waits for it instead of writing over it.
 */
const lockFile = (name: string) => path.join(WORKSPACE, 'tools', name, '.downloading')

/** The process downloading a tool model now, if another one is. */
export async function downloading(name: string): Promise<number | undefined> {
  const pid = Number(await fs.readFile(lockFile(name), 'utf8').catch(() => ''))
  if (!pid || pid === process.pid) return undefined
  try {
    process.kill(pid, 0)
    return pid
  } catch (err) {
    // EPERM: alive, but not ours to signal; otherwise a copy that stopped mid-download left a stale lock
    return (err as NodeJS.ErrnoException).code === 'EPERM' ? pid : undefined
  }
}

async function locked(name: string, get: () => Promise<boolean>): Promise<boolean> {
  if (await downloading(name)) return print(`${name} is being downloaded now by another copy that shares this models folder; wait for it to finish, then it is here for this copy too`), false
  await fs.mkdir(path.dirname(lockFile(name)), { recursive: true })
  await fs.writeFile(lockFile(name), String(process.pid))
  try {
    return await get()
  } finally {
    await fs.rm(lockFile(name), { force: true })
  }
}

export async function modelCommand(args: string[]): Promise<boolean> {
  const [sub, name, ...rest] = args
  if (sub === 'list' && !name) {
    for (const t of TOOL_MODELS) print(`  ${(await toolPresent(t)) ? '●' : '○'} ${t.name.padEnd(12)} ${t.kind} · ${t.action} · ${t.repo} · ${t.license} · ${t.mb} MB`)
    for (const t of TRACKER_MODELS) print(`  ${(await trackerPresent(t)) ? '●' : '○'} ${t.name.padEnd(12)} ${t.kind} · ${t.file} · ${t.license} · ${t.mb} MB`)
    for (const s of SEE_MODELS) print(`  ${(await seePresent(s)) ? '●' : '○'} ${s.name.padEnd(12)} ${s.kind} · ${s.tag} in Ollama · ${s.repo} · ${s.license} · ${s.mb} MB`)
    for (const b of BIG_MODELS) print(`  ${(await bigPresent(b)) ? '●' : '○'} ${b.name.padEnd(12)} ${b.kind} · ${b.tag} in Ollama · ${b.repo} · ${b.license} · ${b.gb} GB · needs ${b.memoryGB} GB of memory`)
    for (const e of ENCODER_MODELS) print(`  ${(await encoderPresent(e)) ? '●' : '○'} ${e.name.padEnd(12)} ${e.kind} · ${e.repo} · ${e.license} · ${e.mb} MB`)
    print('  ● here   ○ not downloaded: model get <name>')
    return true
  }
  const t = name ? toolModel(name) : undefined
  if (sub === 'get' && t && !rest.length) return locked(t.name, () => get(t))
  const s = name ? SEE_MODELS.find((x) => x.name === name) : undefined
  if (sub === 'get' && s && !rest.length) return locked(s.name, () => getSee(s))
  const big = name ? BIG_MODELS.find((x) => x.name === name) : undefined
  if (sub === 'get' && big && !rest.length) return locked(big.name, () => getBig(big))
  const tr = name ? trackerModel(name) : undefined
  if (sub === 'get' && tr && !rest.length) return locked(tr.name, () => getTracker(tr))
  const e = name ? encoderModel(name) : undefined
  if (sub === 'get' && e && !rest.length) return locked(e.name, () => getEncoder(e))
  if (sub === 'get' && name && !rest.length && HF_BASES.some((b) => b.id === name)) return getBase(name)
  print(`usage: model list | model get <${[...TOOL_MODELS, ...TRACKER_MODELS, ...SEE_MODELS, ...BIG_MODELS, ...ENCODER_MODELS].map((x) => x.name).join('|')}> | model get <${HF_BASES.map((b) => b.id).join('|')}>`)
  return false
}
