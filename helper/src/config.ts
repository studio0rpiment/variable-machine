import { fileURLToPath } from 'node:url'
import path from 'node:path'

/** Repo root: helper/src/ → ../.. ; in a project's own copy the helper is one file, helper/helper.mjs → .. */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), process.env.VM_BUILT_FOR ? '..' : '../..')
export const WORKSPACE = path.join(ROOT, 'workspace')
export const UI_DIST = path.join(ROOT, 'ui', 'dist')
export const PYTHON_PROJECT = path.join(ROOT, 'python')

/** Localhost only, never 0.0.0.0 — there is no auth. */
export const HOST = '127.0.0.1'
export const PORT = Number(process.env.VARIABLE_MACHINE_PORT ?? 4817)
export const OLLAMA_URL = new URL(process.env.OLLAMA_HOST_URL ?? 'http://127.0.0.1:11434')

/** The folders §4 of the plan lays out (plus raw/, where downloaded sources are kept before conversion, shared/, where zips come and go, tools/, images/ and outputs/ for the image tools, audio/ for Voice, gestures/ for Move, research/ for the research bot, classifiers/ for image moods latents/ for the latent image and dreams/ for the dream installation); created on startup so the watcher and `ls` have something to show. */
export const WORKSPACE_DIRS = ['hf', 'raw', 'data', 'runs', 'adapters', 'fused', 'gguf', 'merges', 'chat', 'modelfiles', 'shared', 'uploads', 'tools', 'images', 'outputs', 'audio', 'gestures', 'packages', 'research', 'classifiers', 'latents', 'dreams', 'sounds']
