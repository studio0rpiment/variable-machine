import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { WebSocketServer, type WebSocket } from 'ws'
import { HOST, PORT, UI_DIST, WORKSPACE, WORKSPACE_DIRS } from './config.ts'
import { addClient, broadcast, send } from './hub.ts'
import { probe, status } from './status.ts'
import { proxyOllama } from './proxy.ts'
import { serveStatic } from './static.ts'
import { watchBuild, watchWorkspace } from './watcher.ts'
import { sweepConflicts } from './conflicts.ts'
import { linkModelsFolder } from './modelsFolder.ts'
import { handleCommand, handleLine, saveModelfile, stopRunning } from './terminal.ts'
import { serveWorkspaceApi } from './workspace.ts'
import { serveOpenData } from './opendata.ts'
import { stopPipeline } from './pipeline.ts'
import { ollamaPost } from './ollama.ts'
import type { ClientEvent } from './shared/events.ts'
import { keep, sweep } from './temporary.ts'
import { addRunner, pageDone } from './pagerun.ts'
import { gestureLive } from './gestures.ts'

// workspace/hf/hub and workspace/tools lead to the models folder every copy shares (modelsFolder.ts)
await linkModelsFolder()
for (const dir of WORKSPACE_DIRS) {
  try {
    fs.mkdirSync(path.join(WORKSPACE, dir), { recursive: true })
  } catch {
    // a link to a models folder on a drive that isn't plugged in: linkModelsFolder has said so
  }
}

const ORIGINS = new Set([`http://localhost:${PORT}`, `http://127.0.0.1:${PORT}`])

/**
 * The helper runs commands for whoever talks to it, so only this page may.
 * Browsers always send Origin on cross-site requests and WebSocket upgrades;
 * tools like curl send none and are already local.
 */
function isAllowedOrigin(origin: string | undefined) {
  return origin === undefined || ORIGINS.has(origin)
}

/**
 * DNS rebinding: a web page can point its own domain at 127.0.0.1 and then
 * read from here with plain GETs, which carry no Origin. Its requests still
 * name its own domain in Host, so only our own names are let in.
 */
const HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`, `[::1]:${PORT}`])
function isAllowedHost(host: string | undefined) {
  return !!host && HOSTS.has(host.toLowerCase())
}

const server = http.createServer((req, res) => {
  if (!isAllowedHost(req.headers.host) || !isAllowedOrigin(req.headers.origin)) {
    res.writeHead(403).end()
    return
  }
  if (req.url?.startsWith('/ollama/')) {
    void proxyOllama(req, res)
    return
  }
  if (req.url?.startsWith('/api/opendata/')) {
    void serveOpenData(req, res)
    return
  }
  // the launcher asks which version is running, to restart an older one after an update
  if (req.url === '/api/version') {
    res.writeHead(200, { 'content-type': 'text/plain' }).end(status.version ?? '')
    return
  }
  if (req.url?.startsWith('/api/workspace')) {
    void serveWorkspaceApi(req, res)
    return
  }
  serveStatic(req, res)
})

const wss = new WebSocketServer({ noServer: true })
server.on('upgrade', (req, socket, head) => {
  if (new URL(req.url ?? '/', 'http://x').pathname !== '/ws' || !isAllowedHost(req.headers.host) || !isAllowedOrigin(req.headers.origin)) {
    socket.destroy()
    return
  }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws))
})

const alive = new WeakMap<WebSocket, boolean>()

wss.on('connection', (ws) => {
  addClient(ws)
  alive.set(ws, true)
  ws.on('pong', () => alive.set(ws, true))
  send(ws, { type: 'status', ...status })
  ws.on('message', (data) => {
    let event: ClientEvent
    try {
      event = JSON.parse(String(data)) as ClientEvent
    } catch {
      return
    }
    switch (event.type) {
      case 'terminal.input':
        void handleLine(event.line)
        break
      case 'command':
        handleCommand(event.id, event.line)
        break
      case 'modelfile.save':
        saveModelfile(event.name, event.text)
        break
      case 'modelfile.keep':
        void keep(event.name)
        break
      case 'terminal.stop':
        stopRunning()
        break
      case 'ollama.unload':
        void ollamaPost('/api/generate', { model: event.model, keep_alive: 0 }).catch(() => {})
        break
      case 'page.ready':
        addRunner(ws)
        break
      case 'gesture.live':
        gestureLive(event.name, event.label, event.confidence)
        break
      case 'page.done':
        void pageDone(event.id, event.ok, event.message, event.outputs ?? [])
        break
      case 'pipeline.stop':
        stopPipeline(event.runId)
        break
      case 'pipeline.run':
        // GUI recipes are sent as `command` lines (train …, export …), so typed and clicked runs are the same thing.
        send(ws, { type: 'terminal.output', text: 'send recipes as commands, e.g. train <name> --data <dataset>\r\n' })
        break
    }
  })
})

/**
 * The one timer in Variable Machine. Everything else is event-driven, but a half-open
 * socket (laptop slept, network dropped) produces no event at all, so the only
 * way to notice it is to ask: every 15s each client is pinged, and one that
 * didn't answer the previous ping is closed. The `heartbeat` event lets the
 * page know the helper is still there.
 */
const HEARTBEAT_MS = 15_000
setInterval(() => {
  for (const ws of wss.clients) {
    if (!alive.get(ws)) {
      ws.terminate()
      continue
    }
    alive.set(ws, false)
    ws.ping()
  }
  broadcast({ type: 'heartbeat', at: Date.now() })
}, HEARTBEAT_MS)

watchWorkspace()
watchBuild(UI_DIST)
// Any "[conflicted]" files a sync service left while the helper was off.
void sweepConflicts(WORKSPACE).then(() => sweepConflicts(UI_DIST))
void probe()

// Temporary variants: removed when Variable Machine stops, and at start for any a hard stop left behind.
const tidy = (names: string[]) => names.length && console.log(`removed temporary variants: ${names.join(', ')}`)
void sweep().then(tidy, () => {})
let stopping = false
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
  process.on(signal, () => {
    if (stopping) return process.exit(0) // a second Ctrl-C doesn't wait
    stopping = true
    void sweep()
      .then(tidy, () => {})
      .finally(() => process.exit(0))
  })
}

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code !== 'EADDRINUSE') throw err
  console.error(`\nport ${PORT} is taken: Variable Machine (or something else) is already running there.`)
  console.error(`open http://localhost:${PORT}, stop the other copy, or run with VARIABLE_MACHINE_PORT=<another port>.\n`)
  process.exit(1)
})

server.listen(PORT, HOST, () => {
  const url = `http://localhost:${PORT}`
  console.log(`${process.env.VARIABLE_MACHINE_NAME || 'Variable Machine'} → ${url}${status.project ? ` (one project: ${status.project})` : ''}`)
  if (process.env.VARIABLE_MACHINE_OPEN === '1') {
    import('node:child_process').then(({ spawn }) => spawn('open', [url], { stdio: 'ignore', detached: true }).unref())
  }
})
