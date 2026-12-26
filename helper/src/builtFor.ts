/**
 * A project's own copy, made by scripts/build-project.ts: the research bot, the
 * latent image, the dream cards, Mawazo's model or the sound style on its own, to share. Its helper answers the
 * shared commands (files, ollama, data, train, export, package, model, zip…) and
 * its own project's; the other projects' and cards' commands aren't offered.
 * The build sets VM_BUILT_FOR; in Variable Machine it is unset, and every
 * command is there.
 */
export const BUILT_FOR = process.env.VM_BUILT_FOR as 'research' | 'latent' | 'dream' | 'mawazo' | 'sound' | undefined

/** Commands that belong to a project or card, with the project copies that keep them. */
const BELONGS: Record<string, string[]> = {
  papers: ['research'],
  latent: ['latent', 'dream'],
  look: ['latent', 'dream'],
  dream: ['dream'],
  sound: ['sound'],
  speak: [],
  listen: [],
  gesture: [],
  osc: [],
  ask: [],
  mood: [],
}

/** Whether this copy offers the command. */
export const offered = (cmd: string) => !BUILT_FOR || !(cmd in BELONGS) || BELONGS[cmd].includes(BUILT_FOR)

/** A help text with the lines for commands this copy doesn't offer left out. */
export const helpFor = (help: string) =>
  BUILT_FOR
    ? help
        .split('\n')
        .filter((l) => {
          const first = l.trim().split(/\s+/)[0]
          return !first || offered(first) || !/^ {2}\S/.test(l)
        })
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
    : help
