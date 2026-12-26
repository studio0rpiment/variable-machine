import fs from 'node:fs/promises'
import path from 'node:path'
import { WORKSPACE } from './config.ts'
import { broadcast, print } from './hub.ts'
import { markIfNew } from './temporary.ts'
import { trashCommand } from './trash.ts'
import { status } from './status.ts'
import { splitWords } from './shared/quote.ts'
import { refuse, scopePath, spawnStreamed } from './run.ts'
import { ollamaCommand } from './ollamaCommands.ts'
import { dataCommand } from './data.ts'
import { recipeCommand } from './recipes.ts'
import { formatChecks, runDoctor } from './doctor.ts'
import { unzipCommand, zipCommand } from './share.ts'
import { modelCommand } from './tools.ts'
import { pythonCommand } from './ready.ts'
import { modelsCommand } from './modelsFolder.ts'
import { lookCommand } from './pagerun.ts'
import { voiceCommand } from './voice.ts'
import { gestureCommand, oscCommand } from './gestures.ts'
import { askCommand } from './table.ts'
import { packageCommand } from './package/index.ts'
import { papersCommand } from './papers.ts'
import { moodCommand } from './mood.ts'
import { latentCommand } from './latent.ts'
import { dreamCommand } from './dream.ts'
import { soundCommand } from './sound.ts'
import { BUILT_FOR, helpFor, offered } from './builtFor.ts'

export { stopRunning } from './run.ts'

/**
 * The terminal (plan §7). Not a shell and not a pty: a line is split into
 * words, matched against an allowlist, and the real program is spawned with
 * child_process.spawn and no shell, so nothing is ever interpolated.
 *
 * Typed lines and lines the GUI composes take the same path; only the echo
 * differs (› typed, ▸ GUI), and a GUI line reports back with `command.done`.
 */

const HELP = `commands
  ollama list | show <model> | pull <model> | rm <model>
  ollama create <name> -f workspace/modelfiles/<name>.Modelfile [-q q4_K_M]
  ollama run-once <model> [--system "<text>"] [--image images/<set>/<photo>] [--no-think] [--format json|<schema>] <prompt…>
  data new [--format chat|preference] | import dolly | validate | split | count | append <name>   (data help)
  data profile | questions | rows raw/<table> …       a table: what's in it, questions → queries, or its rows as text   (data help)
  ask <model> raw/<table> "<question>"             the model writes a query, the table answers it
  ask check <model> <dataset>                      how often its queries give the right answer, on questions set aside
  package <model>                                  an "ask the table" model, or a relevance judge, as a folder for another project: workspace/packages/<model>
  papers search | screen | decide | add | summarise | list | check | pool | judge <name> …, papers keys   the research bot: papers, archives, newspapers and patents on a topic   (papers help)
  ls | cat | head | tail | wc <path>                   inside workspace/ only
  zip <data|adapters|merges|runs|fused|images|audio|gestures|packages|research|classifiers|latents|sounds>/<name>   share an artifact: workspace/shared/<kind>-<name>.zip
  unzip <file.zip>                                 put a shared artifact back where it belongs
  trash <data|raw|runs|adapters|merges|fused|tools|images|outputs|audio|gestures|packages|research|classifiers|latents|dreams|sounds>/<name>  move it to the Trash, to start over
  models folder [<path>|workspace]   where downloaded models are kept; a folder (a drive) that every copy shares
  status   doctor   help   clear
  ctrl-c stops what is running

  train <adapter> --data <dataset> [--base <hf id>] [--type lora|dora|full] [--rank] [--layers] [--lr] [--iters] [--batch] [--max-seq]
  fuse <adapter|merge> [--name]
  register <fused> [--name <model>] [--quantize int8|int4|none] [--system "<text>"]
  export <adapter|merge> [--name <model>] [--quantize int8|int4|none]    fuse + register in one go
  merge <name> --a <adapter> --b <adapter> [--t 0.5]    (1 - t)·A + t·B, exactly (stacked: the ranks add)
  prefer <adapter> --data <preference set> [--model <hf id|workspace/fused/NAME>] [--beta 0.1] [--iters 100] [--lr 2e-5] [--sft 0]

  model list | model get <cutout|depth|select>    ready-made tool models, into workspace/tools/
  model get <smolvlm-256m|smolvlm-500m>           a model that sees: its GGUFs into workspace/tools/, then ollama create
  model get <hf id>                               a training base, now rather than on the first train: workspace/hf/
  python get <latent|mood|sees|voice>…            a project's Python packages, now rather than on its first command
  look <cutout|depth|select> images/<set>/<photo> [--point x,y]… [--not x,y]…   runs in the page; into workspace/outputs/
  look example classic-cv                         the example photos: duck, teapot, bunny
  look museum "<search>" <set> [--limit 40]       public-domain artworks (CC0) from the Art Institute of Chicago

  speak <name> "<text>" [--voice <voice>]          a model reads it aloud: workspace/audio/spoken/<name>.wav
                                                   voices: soprano robot baritone (Soprano), aiden ryan serena vivian (Qwen3-TTS)
  listen audio/<set>/<file>.wav [--language English]   a speech model writes down what it hears

  sound add <set> <file or folder> …              your own recordings, one song or many, copied into workspace/sounds/<set>/
  sound describe <set> <song> "<words>"           what a song is, in words; sound remove <set> <song> takes one out
  sound train <set> [--size small|medium] [--songs a,b] [--steps 1000]   one adapter for Stable Audio 3, trained on all the set's songs, or those named
  sound get <small|medium> [--training]           Stable Audio 3, by Stability AI (1.9 or 6.9 GB; 0.9 or 2.9 GB more to train): makes sound from words
  sound folder <path>                             use a copy of Stable Audio 3 that is already on this Mac
  sound make <set> "<prompt>" [--with <adapter>] [--strength 0.5] [--seed n] [--seconds 30] [--compare]   a sound from your own words: workspace/sounds/<set>-made/ (sound make alone lists every option)

  model get kandinsky                             Kandinsky 2.2, a picture encoder and decoder for the latent image (9 GB): workspace/tools/kandinsky/
  latent example <set>                            a made-up person's photo roll, three screenshots drawn from prompts, to try the card
  model get taesd                                 TAESD, a tiny autoencoder for the latent image on an 8 GB Mac (10 MB): workspace/tools/taesd/
  latent make <name> images/<set> [--with taesd]  a collection's latent image, its axes and its check: workspace/latents/<name>/
  latent train <name> [--steps 800]               the decoder learns the collection (LoRA, about 20 min), and draws it again
  latent gallery <name> images/<set> [--brings 4] each picture measured against the latent image: workspace/outputs/<set>-<name>/
  latent ways <name>                              the composite and the average in the decoder's codes, beside the drawing and the pixel average
  latent themes <name> [--themes 5]               what recurs in the set: groups, each with a composite, its centre drawn and words
  latent walk <name> --to theme-1|picture-12|words|"a sentence"   an animation out from the latent image
  latent room <name> [<text> …]                   the installation's page, #latent-room/<name>, with passages of the texts beside it
  latent respond <name> --pick 3,7,12             a visitor's choice of pictures, drawn as their latent image (the room runs it)
  dream cards <prefix>                            16 demo cards drawn from prompts (Kandinsky's prior): workspace/images/<prefix>-who … -where
  dream drawings <set>   30 demo drawings in one ink style, to train a style on (latent make, latent train)
  dream deck <name> --who images/<set> --what … --when … --where …   a dream installation's deck, 4 cards a quality: workspace/dreams/<name>/
  dream guide <name> raw/<text> [uploads/<file>.txt …]   the texts its combinations are interpreted with
  dream interpret <name> (--combination 1-2-3-4 | --all) [--model qwen3:4b|none] [--again] [--chinese]   a combination's interpretation, from the guide texts
  dream rows <name> <set> [--by qwen3:4b] [--keep]   the readings as training rows for a dream reader of your own
  dream draw <name> (--combination 1-2-3-4 | --all) [--variations 2] [--with cards|prior] [--lead 0.4] [--sentence 0.4] [--average 0] [--style latents/<name>] [--again]   its variations, drawn by Kandinsky
  dream draw <name> --combination 1-2-3-4 --variation n [--seed s] …   one variation drawn again; the others are kept
  dream mix <name> (--combination 1-2-3-4 | --all) --average 0.25   the cards' pixel average mixed into the drawings again, at a new share
  dream average <name>                            the pixel average of each combination's drawings, and of every drawing in the dream
  dream choose <name> --who n --what n --when n --where n [--dream "…"]   a visitor's combination
  dream respond <name> [--read-words] [--chinese]           its interpretation and variations, made ahead or now; the room page is #room/<name>
  model get siglip                                a picture encoder for image moods: workspace/tools/siglip/
  mood describe <dataset> --texts raw/<text> …    each mood's prompt and sentences from the texts: data/<dataset>/labels.md
  mood train <name> --data <picture dataset>      a mood classifier, checked on rows set aside: workspace/classifiers/<name>/
  mood gallery <classifier> images/<set>          each picture's mood, confidence and reason: workspace/outputs/<set>-<classifier>/

  model get hands | model get body                the trackers that find points on a hand or a body (gesture tab)
  gesture new <name> --tracker hands|body          a set of your gestures (hands: one hand or two): workspace/gestures/<name>/
  gesture example example-hands                    a set that comes with the app: three hand gestures, ready to train
  gesture train <name> [--k 5]                     k-nearest neighbours: check on every fifth example, keep them all
  gesture clear <name> <gesture>                   forget one gesture's examples
  gesture send <name> --port 9000 [--address /vm/<name>] | --stop   while testing, OSC to this computer
  osc send <port> <address> [values…]              one OSC message to 127.0.0.1, to try a connection
`


/** Flags each file command may take. Anything else, and anything that would follow a file (tail -f), is refused. */
const FILE_FLAGS: Record<string, RegExp> = {
  ls: /^-[lahRtrS1F]+$/,
  cat: /^-n$/,
  head: /^-(n|c)?\d*$/,
  tail: /^-(n|c)?\d*$/,
  wc: /^-[lwcm]+$/,
}
const FLAGS_WITH_VALUE = new Set(['-n', '-c'])

async function fileCommand(cmd: string, args: string[]): Promise<boolean> {
  const flags = FILE_FLAGS[cmd]
  const out: string[] = []
  let files = 0
  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    if (a.startsWith('-')) {
      if (!flags.test(a)) return refuse(`${cmd} ${a}`)
      out.push(a)
      if (FLAGS_WITH_VALUE.has(a)) {
        const v = args[++i]
        if (!v || !/^\d+$/.test(v)) {
          print(`${cmd}: ${a} needs a number`)
          return false
        }
        out.push(v)
      }
      continue
    }
    const scoped = scopePath(a)
    if (!scoped) {
      print(`outside workspace/: ${a}`)
      return false
    }
    out.push(scoped)
    files++
  }
  if (!files) {
    if (cmd !== 'ls') {
      print(`${cmd}: needs a file inside workspace/`)
      return false
    }
    out.push('workspace')
  }
  return spawnStreamed(cmd, out)
}

function printStatus() {
  const yes = (b: boolean) => (b ? 'yes' : 'no')
  print(`ollama   ${status.ollama ? `yes ${status.ollamaVersion ?? ''}` : 'no — start the Ollama app'}`)
  print(`uv       ${yes(status.uv)}`)
  print(`mlx-lm   ${status.mlx ? 'yes' : 'no — run: uv sync --project python'}`)
  print(`memory   ${status.memoryGB}GB · tier ${status.tier} · ${status.arch}`)
  return true
}

async function runLine(line: string, gui: boolean): Promise<boolean> {
  print(gui ? `▸ ${line}` : `\x1b[2m›\x1b[22m ${line}`)
  let words: string[]
  try {
    words = splitWords(line)
  } catch (err) {
    print((err as Error).message)
    return false
  }
  const [cmd, ...args] = words
  // a project's own copy: another project's command isn't here
  if (!offered(cmd)) return print(`${cmd}: not part of this copy, which is made for one project (${BUILT_FOR}); it is in Variable Machine`), false
  if (cmd in FILE_FLAGS) return fileCommand(cmd, args)
  if (cmd === 'ollama') return ollamaCommand(args)
  if (cmd === 'data') return dataCommand(args, line)
  if (['train', 'fuse', 'register', 'export', 'merge', 'prefer'].includes(cmd)) return recipeCommand(cmd, args, line)
  if (cmd === 'model') return modelCommand(args)
  if (cmd === 'models') return modelsCommand(args)
  if (cmd === 'python') return pythonCommand(args)
  if (cmd === 'look') return lookCommand(args, line)
  if (cmd === 'speak' || cmd === 'listen') return voiceCommand(cmd, args, line)
  if (cmd === 'gesture') return gestureCommand(args, line)
  if (cmd === 'osc') return oscCommand(args)
  if (cmd === 'ask') return askCommand(args)
  if (cmd === 'package') return packageCommand(args, line)
  if (cmd === 'papers') return papersCommand(args, line)
  if (cmd === 'mood') return moodCommand(args, line)
  if (cmd === 'latent') return latentCommand(args, line)
  if (cmd === 'dream') return dreamCommand(args, line)
  if (cmd === 'sound') return soundCommand(args)
  if (cmd === 'zip') return zipCommand(args)
  if (cmd === 'trash') return trashCommand(args)
  if (cmd === 'unzip') return unzipCommand(args)
  if (cmd === 'help') return print(helpFor(HELP)), true
  if (cmd === 'status') return printStatus()
  if (cmd === 'doctor') {
    const checks = await runDoctor()
    formatChecks(checks).forEach((l) => print(l))
    return checks.every((c) => c.ok || c.warn)
  }
  if (cmd === 'clear') return broadcast({ type: 'terminal.output', text: '\x1b[2J\x1b[3J\x1b[H' }), true
  return refuse(cmd)
}

/** Lines wait their turn, as typed-ahead input does in a shell. GUI work joins the same queue. */
let queue: Promise<unknown> = Promise.resolve()

function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const next = queue.then(job)
  queue = next.catch((err: Error) => print(`error: ${err.message}`))
  return next
}

export function handleLine(line: string) {
  const trimmed = line.trim()
  if (trimmed) void enqueue(() => runLine(trimmed, false))
}

export function handleCommand(id: string, line: string) {
  void enqueue(() => runLine(line.trim(), true)).then(
    (ok) => broadcast({ type: 'command.done', id, ok }),
    () => broadcast({ type: 'command.done', id, ok: false }),
  )
}

export const MODELFILE_NAME = /^[a-z0-9][a-z0-9._-]{0,63}$/

/** Write workspace/modelfiles/<name>.Modelfile, in queue order so a create sent next reads this version. */
export function saveModelfile(name: string, text: string) {
  if (!MODELFILE_NAME.test(name)) return print(`modelfile name must be lowercase letters, digits, . _ - : ${name}`)
  void enqueue(async () => {
    await markIfNew(name) // made on the Modelfile tab: temporary until kept
    const file = path.join(WORKSPACE, 'modelfiles', `${name}.Modelfile`)
    await fs.mkdir(path.dirname(file), { recursive: true })
    await fs.writeFile(file, text.endsWith('\n') ? text : text + '\n')
    print(`\x1b[2m  wrote workspace/modelfiles/${name}.Modelfile\x1b[22m`)
  })
}
