/**
 * The research bot's searching, in one place: the helper's `papers` commands
 * and a package's research.js both use it. Search code finds real items, from
 * OpenAlex, Semantic Scholar, arXiv, Crossref, RSS feeds, the Internet
 * Archive (its catalogue and its full text), the Library of Congress's
 * newspapers, US patents (Google Patents pages, fetched by number only) and,
 * for the creative arts, Matters in Media Art's guidelines and Rhizome's
 * ArtBase; a model only writes the searches, screens and summarises. Nothing here asks a
 * model for a citation, and no field (humanities, sciences, technology, arts) comes
 * from a model: it is read from the source's own label.
 *
 * Plain fetch and no Node modules, so it bundles for a web page and for Node.
 */

/** The four fields every search is written for, so a topic is always looked for outside its own field. An item's fields come from its source's labels (see fieldsOf). */
export type Field = 'humanities' | 'sciences' | 'technology' | 'arts'
export const FIELDS: Field[] = ['humanities', 'sciences', 'technology', 'arts']

/** One search that found an item: where, with what words, at which address (keys taken out), and when. */
export interface Hit {
  source: string
  search: string
  address: string
  at: string
}

/** Words copied from the item's own text, and where in it they are. */
export interface Quote {
  text: string
  where: string
}

export interface Item {
  /** what it is known by here: doi:…, arxiv:…, patent:US…, ia:<archive identifier>, artbase:Q…, europeana:/<dataset>/<record>, u:<address> (an item you entered yourself), or t:<normalised title> */
  key: string
  title: string
  abstract: string
  authors: string[]
  year?: number
  venue?: string
  /** its page */
  url: string
  doi?: string
  arxiv?: string
  /** a US patent's number, as US661619 */
  patent?: string
  /** an Internet Archive identifier: archive.org/details/<it> */
  archive?: string
  /** a Rhizome ArtBase item, as Q2951: artbase.rhizome.org/wiki/<it> */
  artbase?: string
  /** a Europeana record, as /227/https___id_kulturpool_at_…: europeana.eu/item<it> */
  europeana?: string
  /** what the source says it is, in its own words: journal-article, book-chapter, proceedings-article, preprint… (Crossref, OpenAlex) */
  type?: string
  /** an organisation as its author, when no person is named: Matters in Media Art */
  org?: string
  /** its own licence, as the source states it: CC BY 4.0, CC-BY-NC, "none stated (copyrighted to its artists)" */
  licence?: string
  openalex?: string
  /** a copy anyone can read, when there is one */
  oa?: string
  /** how many works cite it, by the source that counted most */
  cited?: number
  kind: 'paper' | 'article' | 'post' | 'patent' | 'book' | 'newspaper' | 'artwork'
  /** which sources had it */
  sources: string[]
  /** how it was found: a search, a seed's references or citations, a feed */
  found: string[]
  /** the sources' own subject labels, as "OpenAlex: Arts and Humanities" */
  labels?: string[]
  /** the fields those labels belong to; two or more make it a bridge */
  fields?: Field[]
  /** every search that found it */
  hits?: Hit[]
  /** words from its own text, with where they are: full-text search snippets, a newspaper page, your PDF's pages */
  quotes?: Quote[]
  /** your own copy, in the workspace (papers add): uploads/<file>.pdf */
  local?: string
}

export interface Seed {
  /** as the student gave it: a DOI, an arXiv id, an OpenAlex id, or a web address */
  given: string
  item: Item | null
  problem?: string
}

const UA = 'Variable Machine research bot (https://variablemachine.orpiment.studio)'
const TIMEOUT = 20_000

export interface Keys {
  openalex?: string
  semanticScholar?: string
  /** EPO Open Patent Services (later), and Europeana (--europeana), each with a free key of your own */
  epoKey?: string
  epoSecret?: string
  europeana?: string
}

/** An address as it can be shown and kept: any key taken out. */
export const publicAddress = (url: string) => url.replace(/([?&](?:api_key|apikey|wskey|key)=)[^&]*/gi, '$1…')

/** Every search made, in order, as it is made: the caller takes them (splice) to keep a file of the searches. */
export const searchesMade: Hit[] = []
const hit = (source: string, search: string, url: string): Hit => {
  const h = { source, search, address: publicAddress(url), at: new Date().toISOString() }
  searchesMade.push(h)
  return h
}

/** A line of searches.jsonl: one search, its address and date, and what it found. */
export interface Searched extends Partial<Hit> {
  source: string
  search: string
  at: string
  found: number
  error?: string
}

/**
 * Some sources ask for a pace: the Library of Congress blocks for an hour past
 * 20 requests a minute. Each host waits its gap since its last request.
 */
const lastAt = new Map<string, number>()
async function paced(host: string, gap: number) {
  const wait = (lastAt.get(host) ?? 0) + gap - Date.now()
  if (wait > 0) await new Promise((r) => setTimeout(r, wait))
  lastAt.set(host, Date.now())
}

/**
 * A GET with a time limit, so a source that never answers can't stall the
 * search. Browsers refuse to set User-Agent; it is ignored there.
 */
export async function get(url: string, headers: Record<string, string> = {}, again = true, timeout = TIMEOUT): Promise<Response> {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), timeout) // a network request that never answers is the one thing that can't be waited out
  let res: Response
  try {
    res = await fetch(url, { headers: { 'user-agent': UA, ...headers }, signal: ctl.signal })
  } finally {
    clearTimeout(t)
  }
  // 429 is "too many, too fast": the free sources ask for a pause, so wait once and ask again
  if (res.status === 429 && again) {
    await new Promise((r) => setTimeout(r, 3000))
    return get(url, headers, false, timeout)
  }
  return res
}

const entities = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')

/** Tags out, entities in, space squeezed: JATS abstracts, feed descriptions. */
export const plain = (s: string | undefined | null) =>
  entities(entities(s ?? '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()

/** A title as it compares: lowercase letters and digits, single spaces. */
export const normTitle = (t: string) =>
  t
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const cleanDoi = (d: string | undefined | null) => (d ? d.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').replace(/^doi:/i, '').trim().toLowerCase() || undefined : undefined)

function keyOf(x: { doi?: string; arxiv?: string; patent?: string; archive?: string; artbase?: string; europeana?: string; title: string }) {
  if (x.doi && !/^10\.48550\/arxiv\./.test(x.doi)) return `doi:${x.doi}`
  if (x.arxiv) return `arxiv:${x.arxiv}`
  if (x.doi) return `doi:${x.doi}`
  if (x.patent) return `patent:${x.patent}`
  if (x.archive) return `ia:${x.archive}`
  if (x.artbase) return `artbase:${x.artbase}`
  if (x.europeana) return `europeana:${x.europeana}`
  return `t:${normTitle(x.title)}`
}

function item(x: Omit<Item, 'key'>): Item {
  const arxiv = x.arxiv ?? /^10\.48550\/arxiv\.(.+)$/i.exec(x.doi ?? '')?.[1]?.toLowerCase()
  const labels = x.labels?.length ? [...new Set(x.labels)] : undefined
  const fields = labels ? fieldsOf(labels) : undefined
  return { ...x, arxiv, ...(labels && { labels }), ...(fields?.length && { fields }), key: keyOf({ ...x, arxiv }) }
}

const union = <T>(a: T[] | undefined, b: T[] | undefined, same: (x: T, y: T) => boolean = (x, y) => x === y) => {
  if (!a?.length && !b?.length) return undefined
  const out = [...(a ?? [])]
  for (const y of b ?? []) if (!out.some((x) => same(x, y))) out.push(y)
  return out
}

/** One item found twice becomes one: what one source lacks (an abstract, a free copy, a citation count, a label) is taken from the other, and every place it was found is kept. */
export function merge<T extends Item>(same: T, x: Item): T {
  if (x.abstract.length > same.abstract.length) same.abstract = x.abstract
  same.doi ??= x.doi
  same.arxiv ??= x.arxiv
  same.patent ??= x.patent
  same.archive ??= x.archive
  same.artbase ??= x.artbase
  same.europeana ??= x.europeana
  same.type ??= x.type
  same.org ??= x.org
  same.licence ??= x.licence
  same.openalex ??= x.openalex
  same.oa ??= x.oa
  same.year ??= x.year
  same.venue ??= x.venue
  same.local ??= x.local
  if (!same.authors.length) same.authors = x.authors
  same.cited = Math.max(same.cited ?? 0, x.cited ?? 0) || undefined
  same.sources = union(same.sources, x.sources)!
  same.found = union(same.found, x.found)!
  const labels = union(same.labels, x.labels)
  if (labels) (same.labels = labels), (same.fields = fieldsOf(labels))
  const hits = union(same.hits, x.hits, (a, b) => a.address === b.address)
  if (hits) same.hits = hits
  const quotes = union(same.quotes, x.quotes, (a, b) => a.text === b.text)
  if (quotes) same.quotes = quotes.slice(0, 8)
  return same
}

/**
 * Remove duplicates: the same DOI, arXiv id or patent number, or failing that
 * the same title once normalised. An item found in several sources is one
 * entry, with every place it was found.
 */
export function dedupe(items: Item[]): Item[] {
  const byKey = new Map<string, Item>()
  const byTitle = new Map<string, Item>()
  for (const x of items) {
    const t = normTitle(x.title)
    // an artwork is one by its record's id: works share titles ("Untitled"), and a paper may be named for one; but one work photographed several times at one archive in Europeana is one
    const name = x.kind !== 'artwork' ? (t.length > 12 ? t : undefined) : x.europeana && t.length > 3 ? `europeana|${x.venue}|${t}` : undefined
    const same = byKey.get(x.key) ?? (x.patent ? byKey.get(`patent:${x.patent}`) : undefined) ?? (name ? byTitle.get(name) : undefined)
    if (!same) {
      const copy = { ...x, sources: [...x.sources], found: [...x.found] }
      byKey.set(x.key, copy)
      if (name) byTitle.set(name, copy)
      continue
    }
    byKey.set(x.key, merge(same, x))
  }
  return [...new Set(byKey.values())]
}

/* ---------- fields, from the sources' own labels ---------- */

/**
 * Which of the four fields a source's label belongs to. A fixed table, so a
 * student can read exactly how it is decided; the model has no part in it.
 * The humanities here take in the social sciences (OpenAlex's domain), except
 * psychology, which goes with the sciences.
 */
const TECHNOLOGY = /^(engineering|chemical engineering|computer science|energy|patent)$/i
/** arts and media arts: the art sources' own label, Semantic Scholar's Art, and OpenAlex's arts subfields (which it files under Arts and Humanities) */
const ARTS = /^(art|visual arts and performing arts|music|conservation|museology)$/i
const HUMANITIES = /^(arts and humanities|social sciences|history|philosophy|linguistics|sociology|political science|economics|business|education|law|geography|business, management and accounting|decision sciences|economics, econometrics and finance)$/i
const SCIENCES = /^(physical sciences|life sciences|health sciences|physics|chemistry|biology|medicine|mathematics|materials science|environmental science|geology|agricultural and food sciences|psychology|neuroscience|earth and planetary sciences)$/i

export function fieldsOf(labels: string[]): Field[] {
  const out = new Set<Field>()
  for (const l of labels) {
    // "OpenAlex: Physics and Astronomy (Physical Sciences)": the field, then its domain, which decides when the field alone doesn't
    const [, word = '', domain = ''] = /^[^:]+:\s*(.*?)\s*(?:\(([^)]*)\))?$/.exec(l) ?? []
    // arXiv's categories: cs.SD, eess.AS, physics.class-ph, q-bio.NC, econ.GN
    const ax = /^arXiv:\s*([a-z-]+)\./i.exec(l)?.[1]?.toLowerCase()
    if (ax) out.add(ax === 'cs' || ax === 'eess' ? 'technology' : ax === 'econ' ? 'humanities' : 'sciences')
    else if (ARTS.test(word)) out.add('arts')
    else if (TECHNOLOGY.test(word)) out.add('technology')
    else if (SCIENCES.test(word)) out.add('sciences')
    else if (HUMANITIES.test(word) || HUMANITIES.test(domain)) out.add('humanities')
    else if (SCIENCES.test(domain)) out.add('sciences')
  }
  return FIELDS.filter((f) => out.has(f))
}

/** An item whose labels are in two or more fields. */
export const isBridge = (x: Pick<Item, 'fields'>) => (x.fields?.length ?? 0) >= 2

/* ---------- OpenAlex: search, and citations both ways ---------- */

interface OaWork {
  id: string
  doi?: string | null
  title?: string | null
  publication_year?: number | null
  cited_by_count?: number
  abstract_inverted_index?: Record<string, number[]> | null
  open_access?: { is_oa?: boolean; oa_url?: string | null }
  primary_location?: { landing_page_url?: string | null; source?: { display_name?: string | null } | null } | null
  authorships?: { author?: { display_name?: string } }[]
  ids?: { arxiv?: string }
  referenced_works?: string[]
  type?: string
  topics?: { subfield?: { display_name?: string }; field?: { display_name?: string }; domain?: { display_name?: string } }[]
}

const OA_FIELDS = 'id,doi,title,publication_year,cited_by_count,abstract_inverted_index,open_access,primary_location,authorships,type,topics'

/** OpenAlex keeps an abstract as word → positions; put the words back in order. */
function unInvert(ix: Record<string, number[]> | null | undefined) {
  if (!ix) return ''
  const words: string[] = []
  for (const [w, ps] of Object.entries(ix)) for (const p of ps) words[p] = w
  return words.filter(Boolean).join(' ')
}

const shortOa = (id: string) => id.replace('https://openalex.org/', '')

function fromOpenAlex(w: OaWork, found: string, h?: Hit): Item | null {
  if (!w.title) return null
  const doi = cleanDoi(w.doi)
  return item({
    title: plain(w.title),
    abstract: plain(unInvert(w.abstract_inverted_index)),
    authors: (w.authorships ?? []).map((a) => a.author?.display_name ?? '').filter(Boolean),
    year: w.publication_year ?? undefined,
    venue: w.primary_location?.source?.display_name ?? undefined,
    url: doi ? `https://doi.org/${doi}` : (w.primary_location?.landing_page_url ?? w.id),
    doi,
    openalex: shortOa(w.id),
    oa: w.open_access?.is_oa ? (w.open_access.oa_url ?? undefined) : undefined,
    cited: w.cited_by_count,
    kind: 'paper',
    ...(w.type && { type: w.type }),
    sources: ['openalex'],
    found: [found],
    // an arts subfield (music, the visual and performing arts…) is named with its field, so it counts as arts rather than humanities
    labels: (w.topics ?? []).flatMap((t) => (t.field?.display_name ? [t.subfield?.display_name && ARTS.test(t.subfield.display_name) ? `OpenAlex: ${t.subfield.display_name} (${t.field.display_name})` : `OpenAlex: ${t.field.display_name}${t.domain?.display_name ? ` (${t.domain.display_name})` : ''}`] : [])),
    ...(h && { hits: [h] }),
  })
}

async function openAlex(path: string, keys: Keys): Promise<OaWork[]> {
  const sep = path.includes('?') ? '&' : '?'
  const res = await get(`https://api.openalex.org/${path}${keys.openalex ? `${sep}api_key=${encodeURIComponent(keys.openalex)}` : ''}`)
  if (res.status === 429) throw new Error('OpenAlex answered 429, too many requests: without a key it has a small daily budget per network (a free key raises it: papers keys)')
  if (!res.ok) throw new Error(`OpenAlex answered ${res.status}`)
  const d = (await res.json()) as { results?: OaWork[] } & OaWork
  return d.results ?? (d.id ? [d] : [])
}

/** Works whose title or abstract has the words, best matches first. */
export async function searchOpenAlex(q: string, n: number, keys: Keys = {}): Promise<Item[]> {
  const p = `works?filter=title_and_abstract.search:${encodeURIComponent(q.replace(/[,:|]/g, ' '))}&per-page=${n}&select=${OA_FIELDS}`
  const ws = await openAlex(p, keys)
  const h = hit('openalex', q, `https://api.openalex.org/${p}`)
  return ws.flatMap((w) => fromOpenAlex(w, `search: ${q}`, h) ?? [])
}

/** A seed as OpenAlex knows it, with its references: a DOI, an arXiv id, an OpenAlex id, or a doi.org / arxiv.org address. */
async function openAlexWork(given: string, keys: Keys): Promise<OaWork | null> {
  const g = given.trim()
  const arxiv = /(?:arxiv\.org\/(?:abs|pdf)\/|^arxiv:)?(\d{4}\.\d{4,5})(v\d+)?/i.exec(g)
  const doi = /(10\.\d{4,9}\/[^\s?#]+)/.exec(g)?.[1]
  const wid = /(?:openalex\.org\/)?(W\d{5,})$/i.exec(g)?.[1]
  const id = wid ? wid : doi ? `doi:${doi.replace(/\.pdf$/, '')}` : arxiv ? `doi:10.48550/arXiv.${arxiv[1]}` : null
  if (!id) return null
  try {
    return (await openAlex(`works/${id}?select=${OA_FIELDS},referenced_works`, keys))[0] ?? null
  } catch {
    return null
  }
}

/** The works a seed cites (backward), up to n, most cited first. */
async function references(w: OaWork, n: number, keys: Keys): Promise<Item[]> {
  const ids = (w.referenced_works ?? []).map(shortOa)
  const out: Item[] = []
  for (let i = 0; i < ids.length; i += 50) {
    const batch = await openAlex(`works?filter=openalex_id:${ids.slice(i, i + 50).join('|')}&per-page=50&select=${OA_FIELDS}`, keys)
    out.push(...batch.flatMap((x) => fromOpenAlex(x, `cited by the seed "${plain(w.title ?? '')}"`) ?? []))
  }
  return out.sort((a, b) => (b.cited ?? 0) - (a.cited ?? 0)).slice(0, n)
}

/** The works that cite a seed (forward), up to n, most cited first. */
async function citedBy(w: OaWork, n: number, keys: Keys): Promise<Item[]> {
  const ws = await openAlex(`works?filter=cites:${shortOa(w.id)}&sort=cited_by_count:desc&per-page=${n}&select=${OA_FIELDS}`, keys)
  return ws.flatMap((x) => fromOpenAlex(x, `cites the seed "${plain(w.title ?? '')}"`) ?? [])
}

/* ---------- Semantic Scholar ---------- */

interface S2Paper {
  paperId: string
  title?: string
  abstract?: string | null
  year?: number | null
  venue?: string | null
  citationCount?: number
  url?: string
  externalIds?: { DOI?: string; ArXiv?: string }
  openAccessPdf?: { url?: string | null } | null
  authors?: { name: string }[]
  s2FieldsOfStudy?: { category: string; source?: string }[] | null
}

/** Papers by relevance. Without a key it shares a small pool with everyone, and often answers 429 (busy). */
export async function searchSemanticScholar(q: string, n: number, keys: Keys = {}): Promise<Item[]> {
  const url = `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(q)}&limit=${n}&fields=title,abstract,year,venue,citationCount,url,externalIds,openAccessPdf,authors,s2FieldsOfStudy`
  const res = await get(url, keys.semanticScholar ? { 'x-api-key': keys.semanticScholar } : {})
  const h = hit('semantic scholar', q, url)
  if (res.status === 429) throw new Error('Semantic Scholar is busy for requests without a key (429)')
  if (!res.ok) throw new Error(`Semantic Scholar answered ${res.status}`)
  const d = (await res.json()) as { data?: S2Paper[] }
  return (d.data ?? []).flatMap((p) =>
    p.title
      ? [
          item({
            title: plain(p.title),
            abstract: plain(p.abstract),
            authors: (p.authors ?? []).map((a) => a.name),
            year: p.year ?? undefined,
            venue: p.venue || undefined,
            url: p.url ?? `https://www.semanticscholar.org/paper/${p.paperId}`,
            doi: cleanDoi(p.externalIds?.DOI),
            arxiv: p.externalIds?.ArXiv?.toLowerCase(),
            oa: p.openAccessPdf?.url || undefined,
            cited: p.citationCount,
            kind: 'paper',
            sources: ['semantic scholar'],
            found: [`search: ${q}`],
            labels: (p.s2FieldsOfStudy ?? []).map((f) => `Semantic Scholar: ${f.category}`),
            hits: [h],
          }),
        ]
      : [],
  )
}

/* ---------- arXiv ---------- */

const tag = (xml: string, t: string) => new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`).exec(xml)?.[1] ?? ''

/** Preprints, every one free to read. The API answers in Atom. */
export async function searchArxiv(q: string, n: number): Promise<Item[]> {
  const words = q.replace(/[^\w\s-]/g, ' ').trim().split(/\s+/).filter(Boolean)
  const url = `https://export.arxiv.org/api/query?search_query=${encodeURIComponent(words.map((w) => `all:${w}`).join(' AND '))}&max_results=${n}`
  const res = await get(url)
  const h = hit('arxiv', q, url)
  if (!res.ok) throw new Error(`arXiv answered ${res.status}`)
  const xml = await res.text()
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => {
    const abs = plain(tag(e, 'id'))
    const id = /abs\/(.+?)(v\d+)?$/.exec(abs)?.[1]?.toLowerCase()
    return item({
      title: plain(tag(e, 'title')),
      abstract: plain(tag(e, 'summary')),
      authors: [...e.matchAll(/<name>([\s\S]*?)<\/name>/g)].map((m) => plain(m[1])),
      year: Number(tag(e, 'published').slice(0, 4)) || undefined,
      venue: 'arXiv',
      url: id ? `https://arxiv.org/abs/${id}` : abs,
      doi: cleanDoi(tag(e, 'arxiv:doi')),
      arxiv: id,
      oa: id ? `https://arxiv.org/pdf/${id}` : undefined,
      kind: 'paper',
      type: 'preprint',
      sources: ['arxiv'],
      found: [`search: ${q}`],
      labels: [...e.matchAll(/<category[^>]*term="([^"]+)"/g)].map((m) => `arXiv: ${m[1]}`),
      hits: [h],
    })
  })
}

/* ---------- Crossref ---------- */

interface CrWork {
  DOI: string
  title?: string[]
  abstract?: string
  author?: { given?: string; family?: string; name?: string }[]
  issued?: { 'date-parts'?: (number | null)[][] }
  'container-title'?: string[]
  'is-referenced-by-count'?: number
  URL?: string
  type?: string
}

/** Everything with a DOI. Abstracts only where the publisher deposited one. */
/**
 * Crossref's search; with jstor, only the works JSTOR registered (DOI prefix
 * 10.2307), each linked to its page at JSTOR. JSTOR has no search a script may
 * use (its robots.txt forbids /action), but its item pages (/stable/…) are open
 * to one, and Crossref holds its records. Reading the full text needs your
 * library's login.
 */
export async function searchCrossref(q: string, n: number, jstor = false): Promise<Item[]> {
  const url = `https://api.crossref.org/works?query=${encodeURIComponent(q)}&rows=${n}${jstor ? '&filter=prefix:10.2307' : ''}&select=DOI,title,abstract,author,issued,container-title,is-referenced-by-count,URL,type`
  const res = await get(url)
  const h = hit(jstor ? 'jstor' : 'crossref', q, url)
  if (!res.ok) throw new Error(`Crossref answered ${res.status}${res.status === 429 ? ', too many requests' : ''}`)
  const d = (await res.json()) as { message?: { items?: CrWork[] } }
  return (d.message?.items ?? []).flatMap((w) =>
    w.title?.[0]
      ? [
          item({
            title: plain(w.title[0]),
            abstract: plain(w.abstract).replace(/^abstract\s*/i, ''),
            authors: (w.author ?? []).map((a) => a.name ?? [a.given, a.family].filter(Boolean).join(' ')).filter(Boolean),
            year: w.issued?.['date-parts']?.[0]?.[0] ?? undefined,
            venue: w['container-title']?.[0],
            url: jstor ? `https://www.jstor.org/stable/${w.DOI.replace(/^10\.2307\//, '')}` : `https://doi.org/${w.DOI}`,
            doi: cleanDoi(w.DOI),
            cited: w['is-referenced-by-count'],
            kind: 'paper',
            ...(w.type && { type: w.type }),
            sources: [jstor ? 'jstor' : 'crossref'],
            found: [`search: ${q}`],
            hits: [h],
          }),
        ]
      : [],
  )
}

/* ---------- feeds: Substacks and blogs ---------- */

/**
 * A feed's posts: RSS (a Substack's is name.substack.com/feed) or Atom. There is
 * no official Substack search, so a Substack comes in by its feed address.
 */
export async function readFeed(url: string, n = 30): Promise<Item[]> {
  const res = await get(url)
  if (!res.ok) throw new Error(`the feed answered ${res.status}`)
  const xml = await res.text()
  const site = plain(tag(xml, 'title'))
  const entries = [...xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/g), ...xml.matchAll(/<entry[\s>]([\s\S]*?)<\/entry>/g)].map((m) => m[1])
  return entries.slice(0, n).flatMap((e) => {
    const title = plain(tag(e, 'title'))
    const link = plain(tag(e, 'link')) || /<link[^>]*href="([^"]+)"/.exec(e)?.[1] || ''
    if (!title || !link) return []
    const date = tag(e, 'pubDate') || tag(e, 'published') || tag(e, 'updated')
    const body = plain(tag(e, 'description') || tag(e, 'summary') || tag(e, 'content:encoded'))
    return [
      item({
        title,
        abstract: body.slice(0, 1500),
        authors: [plain(tag(e, 'dc:creator') || tag(e, 'name'))].filter(Boolean),
        year: Number(new Date(date).getFullYear()) || undefined,
        venue: site,
        url: link,
        oa: link,
        kind: /substack/i.test(url + xml.slice(0, 2000)) ? 'post' : 'article',
        sources: ['feed'],
        found: [`feed: ${url}`],
        hits: [hit('feed', 'every post', url)],
      }),
    ]
  })
}

/* ---------- the Internet Archive: its catalogue, and its full text ---------- */

interface IaDoc {
  identifier: string
  title?: string | string[]
  year?: number | string
  date?: string
  creator?: string | string[]
  description?: string | string[]
  subject?: string | string[]
}
const one = (v: string | string[] | number | undefined) => (Array.isArray(v) ? v[0] : v)
const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : [])
const iaYear = (v: number | string | undefined) => Number(String(v ?? '').slice(0, 4)) || undefined
/** A catalogue's name, as a person's name: "Steffens, Bradley, 1955-" → "Steffens, Bradley" (the dates are the catalogue's, not the name). */
const iaName = (v: string) => plain(v).replace(/,?\s*(?:b\.\s*)?\d{3,4}\??-(?:\d{3,4})?\.?$/, '').replace(/,\s*$/, '').trim()

/**
 * Texts in the Internet Archive whose catalogue entry (title, description,
 * subject) has the words: books, journals, trade press, the Patent Office's
 * Official Gazette and the British Abridgments of specifications.
 */
export async function searchArchive(q: string, n: number): Promise<Item[]> {
  const words = q.replace(/[^\w\s-]/g, ' ').trim().split(/\s+/).filter(Boolean)
  const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(`(${words.join(' AND ')}) AND mediatype:texts`)}&fl[]=identifier&fl[]=title&fl[]=year&fl[]=date&fl[]=creator&fl[]=description&fl[]=subject&rows=${n}&output=json`
  const res = await get(url)
  if (!res.ok) throw new Error(`the Internet Archive answered ${res.status}`)
  const d = (await res.json()) as { response?: { docs?: IaDoc[] } }
  const h = hit('internet archive', q, url)
  return (d.response?.docs ?? []).flatMap((x) => {
    const title = plain(String(one(x.title) ?? ''))
    if (!title) return []
    const page = `https://archive.org/details/${x.identifier}`
    return [
      item({
        title,
        abstract: plain(many(x.description).join(' ')).slice(0, 1500),
        authors: many(x.creator).map(iaName),
        year: iaYear(x.year ?? x.date),
        venue: 'Internet Archive',
        url: page,
        archive: x.identifier,
        oa: page,
        kind: 'book',
        sources: ['internet archive'],
        found: [`search: ${q}`],
        hits: [h],
      }),
    ]
  })
}

interface FtsHit {
  highlight?: { text?: string[] }
  fields?: { identifier?: string[]; meta_title?: string[]; meta_year?: number[]; meta_creator?: string[]; meta_date?: string[]; meta_mediatype?: string[] }
}

/**
 * The Internet Archive's full-text search: the words anywhere in a text's
 * scanned pages, with the passages they are in. Undocumented (the address its
 * own site uses), so it can change or stop without notice; a failure here
 * stops only this source.
 */
export async function searchArchiveText(q: string, n: number): Promise<Item[]> {
  const url = `https://be-api.us.archive.org/ia-pub-fts-api?q=${encodeURIComponent(q)}&size=${n}`
  const res = await get(url)
  if (!res.ok) throw new Error(`the Internet Archive's full-text search answered ${res.status} (it is undocumented, and may have changed)`)
  let d: { hits?: { hits?: FtsHit[] } }
  try {
    d = (await res.json()) as typeof d
  } catch {
    throw new Error("the Internet Archive's full-text search didn't answer in JSON (it is undocumented, and may have changed)")
  }
  const h = hit('internet archive full text', q, url)
  return (d.hits?.hits ?? []).flatMap((x) => {
    const id = x.fields?.identifier?.[0]
    const title = plain(x.fields?.meta_title?.[0] ?? '')
    if (!id || !title) return []
    const page = `https://archive.org/details/${id}`
    // the passages, with the matched words marked {{{so}}}: the marks out
    const passages = (x.highlight?.text ?? []).map((t) => t.replace(/\{\{\{|\}\}\}/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean)
    const inside = `${page}?q=${encodeURIComponent(q)}`
    return [
      item({
        title,
        abstract: passages.join(' … ').slice(0, 1500),
        authors: (x.fields?.meta_creator ?? []).map(iaName),
        year: x.fields?.meta_year?.[0] ?? iaYear(x.fields?.meta_date?.[0]),
        venue: 'Internet Archive',
        url: page,
        archive: id,
        oa: page,
        kind: 'book',
        sources: ['internet archive full text'],
        found: [`full text: ${q}`],
        quotes: passages.slice(0, 4).map((text) => ({ text, where: `the scanned text of "${title}"; its page: search inside at ${inside}` })),
        hits: [h],
      }),
    ]
  })
}

/* ---------- the Library of Congress's newspapers (Chronicling America) ---------- */

interface LocResult {
  title?: string
  date?: string
  url?: string
  id?: string
  description?: string[]
  partof_title?: string[]
  word_coordinates_url?: string
}

/** 20 requests a minute at most, or the Library of Congress blocks for an hour: one every 3.1 seconds, across its hosts. */
const LOC_GAP = 3100

/**
 * US newspaper pages, 1756–1963, searched word by word in their scanned
 * text. Each page's own passage where the words are is fetched for the first
 * few (the page's text is long; the passage is the quote, with where it is).
 */
export async function searchNewspapers(q: string, n: number, passages = 2): Promise<Item[]> {
  const url = `https://www.loc.gov/collections/chronicling-america/?q=${encodeURIComponent(q)}&fo=json&c=${n}&at=results`
  await paced('loc.gov', LOC_GAP)
  // the Library of Congress is slow to answer a search: a minute, not 20 seconds
  const res = await get(url, {}, false, 60_000).catch((err: Error) => {
    throw new Error(err.name === 'AbortError' ? 'the Library of Congress gave no answer in a minute' : err.message)
  })
  if (res.status === 429) throw new Error('the Library of Congress answered 429: past 20 requests a minute it blocks for an hour')
  if (!res.ok) throw new Error(`the Library of Congress answered ${res.status}`)
  const d = (await res.json()) as { results?: LocResult[] }
  const h = hit('library of congress newspapers', q, url)
  const out: Item[] = []
  for (const [i, x] of (d.results ?? []).entries()) {
    if (!x.title || !x.url) continue
    // "Image 2 of New-York tribune (New York [N.Y.]), October 16, 1910"
    const m = /^Image (\d+) of (.+?), ([A-Z][a-z]+ \d{1,2}, \d{4})$/.exec(x.title)
    const paper = m?.[2] ?? x.partof_title?.[0] ?? 'a newspaper'
    const page = x.url.replace(/[?&]q=[^&]*/, '').replace(/\?$/, '')
    let quotes: Quote[] | undefined
    if (i < passages && x.word_coordinates_url) {
      try {
        await paced('loc.gov', LOC_GAP)
        const s = await get(x.word_coordinates_url, {}, false, 30_000)
        const j = s.ok ? ((await s.json()) as Record<string, { relevant_snippet?: string }>) : {}
        const snip = Object.values(j)[0]?.relevant_snippet
        if (snip) quotes = [{ text: snip.replace(/\[\[\/?tag\]\]/g, '').replace(/^\.\.\.\s*|\s*\.\.\.$/g, '').replace(/\s+/g, ' ').trim().slice(0, 600), where: `${paper}, ${m?.[3] ?? x.date}, image ${m?.[1] ?? '?'}: ${page}` }]
      } catch {
        // the passage is a nicety: the page is found without it
      }
    }
    out.push(
      item({
        title: x.title,
        abstract: plain((x.description ?? []).join(' ')).slice(0, 1500),
        authors: [],
        year: Number((x.date ?? '').slice(0, 4)) || undefined,
        venue: paper,
        url: page,
        oa: page,
        kind: 'newspaper',
        sources: ['library of congress newspapers'],
        found: [`newspapers: ${q}`],
        ...(quotes && { quotes }),
        hits: [h],
      }),
    )
  }
  return out
}

/* ---------- the creative arts: Matters in Media Art ---------- */

/**
 * Matters in Media Art (mattersinmediaart.org): guidelines for acquiring,
 * documenting, lending and preserving media artworks, by the New Art Trust,
 * MoMA, SFMOMA and Tate. Its content is CC BY 4.0 and its code MIT (its About
 * page); it has no robots.txt and no terms against automated access. It has no
 * search, so its six guideline pages (not About, whose staff lists match any
 * search) are fetched once a run, a second apart, and searched here, section
 * by section. Served over http only: its https
 * certificate is GitHub's, not its own.
 *
 * Checked on 3 December 2026 and not built, each for its own reason:
 * Rhizome's own site answers scripts with a Cloudflare challenge, and its
 * robots.txt shuts out AI crawlers (its ArtBase is searched through its query
 * service: below); Media Art Archives is a landing page, whose
 * Archive of Digital Art forbids every robot (robots.txt), whose AURORA
 * ARchive didn't answer and whose Radiance asks for a written agreement for
 * any use; the Thoma Foundation's terms forbid linking to any page but its
 * home page without written consent; Media Art Xploration's terms forbid "any
 * robot, spider or other similar automatic technology"; ArtStation and CIFRA
 * refuse scripts outright (a 403, a bot challenge).
 *
 * Checked again the same day, for a channel meant for scripts (OAI-PMH, IIIF,
 * an open API or data dump, Europeana, a Wikidata identifier), and never by
 * getting around a block: none of these archives documents OAI-PMH, IIIF or
 * a data dump, and none has an identifier property on Wikidata. None of them
 * is a Europeana provider, but Europeana carries three other media art
 * archives (Ars Electronica, transmediale, the Inter Media Art Institute):
 * searched with --europeana, below. The Archive of Digital Art, Media Art
 * Xploration and Rhizome's own site get a link to search them yourself
 * (CLOSED, below).
 */
export const MIMA = 'http://mattersinmediaart.org'
const MIMA_PAGES = ['acquiring-time-based-media-art', 'assessing-time-based-media-art', 'lending-time-based-media', 'sustaining-your-collection', 'faq', 'external-resources']
export const MIMA_TERMS = 'Matters in Media Art: content CC BY 4.0, code MIT (mattersinmediaart.org/about.html)'

interface MimaSection {
  page: string
  title: string
  heading: string
  anchor: string
  text: string
}
let mimaSections: Promise<MimaSection[]> | null = null

/** Every section of the six pages: its page, its heading, the nearest anchor above it, and its text. Fetched once. */
function mimaRead(): Promise<MimaSection[]> {
  mimaSections ??= (async () => {
    const out: MimaSection[] = []
    for (const p of MIMA_PAGES) {
      const url = `${MIMA}/${p}.html`
      await paced('mattersinmediaart.org', 1000)
      const res = await get(url)
      if (!res.ok) throw new Error(`Matters in Media Art answered ${res.status} for ${p}.html`)
      // scripts, menus and Material icons (their names are text: play_for_work) out
      const html = (await res.text()).replace(/<(script|style|nav|footer)[\s\S]*?<\/\1>/gi, '').replace(/<i [^>]*material-icons[^>]*>[^<]*<\/i>/gi, '')
      const title = plain(tag(html, 'title')) || p
      let anchor = ''
      // cut at every heading: each piece is a heading and the text under it
      for (const part of html.split(/(?=<h[1-4][\s>])/i)) {
        const h = /^<h[1-4]([^>]*)>([\s\S]*?)<\/h[1-4]>/i.exec(part)
        const id = h ? /\bid="([^"]+)"/.exec(h[1])?.[1] : undefined
        if (id) anchor = id
        const text = plain(h ? part.slice(h[0].length) : part)
        if (!h || text.length < 80) continue
        out.push({ page: p, title, heading: plain(h[2]) || title, anchor, text })
      }
    }
    return out
  })().catch((err: Error) => {
    mimaSections = null
    throw err
  })
  return mimaSections
}

const STOP = new Set(['the', 'and', 'for', 'with', 'from', 'into', 'its', 'their', 'that', 'this', 'how', 'what', 'art', 'arts'])
const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, '')

/**
 * The sections of Matters in Media Art that have most of the search's words,
 * best first. Each is an item of its own, with its page and anchor, and the
 * passage where the words are as its quote.
 */
export async function searchMediaArt(q: string, n: number): Promise<Item[]> {
  const words = [...new Set(q.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)))]
  if (!words.length) return []
  const sections = await mimaRead()
  const h = hit('matters in media art', q, `${MIMA}/ (its six pages, searched here)`)
  const need = words.length === 1 ? 1 : Math.max(2, Math.ceil(words.length / 2))
  return sections
    .map((s) => ({ s, lower: s.text.toLowerCase(), has: words.filter((w) => s.text.toLowerCase().includes(stem(w))) }))
    .filter((x) => x.has.length >= need)
    .sort((a, b) => b.has.length - a.has.length)
    .slice(0, n)
    .map(({ s, has, lower }) => {
      // the passage: from the start of the sentence before the first word found, or else a word's start
      const first = lower.indexOf(stem(has[0]))
      const back = Math.max(0, first - 150)
      const sentence = s.text.lastIndexOf('. ', back)
      const at = sentence >= 0 ? sentence + 2 : back && s.text.lastIndexOf(' ', back) + 1
      const url = `${MIMA}/${s.page}.html${s.anchor ? `#${s.anchor}` : ''}`
      // a section headed only by its page's title is named by its anchor, so two of them stay two items
      const heading = s.heading !== s.title ? s.heading : s.anchor ? s.anchor.replace(/-\d+$/, '').replace(/-/g, ' ') : ''
      return item({
        title: heading ? `${s.title}: ${heading}` : s.title,
        abstract: s.text.slice(0, 1500),
        authors: [],
        year: 2015,
        venue: 'Matters in Media Art (New Art Trust, MoMA, SFMOMA, Tate)',
        org: 'Matters in Media Art',
        licence: 'CC BY 4.0',
        url,
        oa: url,
        kind: 'article',
        sources: ['matters in media art'],
        found: [`media art: ${q}`],
        labels: ['Matters in Media Art: Art'],
        quotes: [{ text: s.text.slice(at, at + 600).trim(), where: `${heading ? `"${heading}", ` : ''}${s.title}: ${url} (CC BY 4.0)` }],
        hits: [h],
      })
    })
}

/* ---------- the creative arts: Rhizome's ArtBase ---------- */

/**
 * Rhizome's ArtBase: born-digital and net art since 1999, about 2,350
 * artworks, kept as linked open data. Searched through its public SPARQL
 * endpoint (the address its own query page uses, from
 * github.com/rhizomedotorg/artbase-query-gui), which answers scripts; the
 * wiki pages themselves send scripts a Cloudflare check, so an item's page is
 * linked, never fetched.
 *
 * One query a run fetches every artwork's record: title, artists, year, the
 * ArtBase's old tags and the artwork's licence. Searches are matched here
 * against those, so a search costs the ArtBase nothing more. The artworks'
 * descriptions are on the wiki pages, not in the query service, so an item's
 * text is its record. Terms: the licence of the metadata isn't stated where a
 * script can read it; the ArtBase's FAQ presumes each artwork copyrighted to
 * its artists unless it states a licence (243 do: CC, GPL or all rights
 * reserved), and the licence is kept with each item.
 */
export const ARTBASE_SPARQL = 'https://query.artbase.rhizome.org/sparql'
export const ARTBASE_TERMS = 'Rhizome ArtBase: records from its public SPARQL endpoint; each artwork copyrighted to its artists unless it states a licence (kept with the item)'

interface ArtbaseRecord {
  id: string
  title: string
  artists: string[]
  year?: number
  tags: string
  licence?: string
}
let artbaseRecords: Promise<ArtbaseRecord[]> | null = null

const ARTBASE_QUERY = `PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX wdt: <https://artbase.rhizome.org/prop/direct/>
PREFIX wd: <https://artbase.rhizome.org/entity/>
SELECT ?a ?title (SAMPLE(?inc) AS ?year) (GROUP_CONCAT(DISTINCT ?artist; separator="|") AS ?artists) (GROUP_CONCAT(DISTINCT ?tg; separator=", ") AS ?tags) (SAMPLE(?licl) AS ?licence) WHERE {
  ?a wdt:P3 wd:Q5 . ?a rdfs:label ?title FILTER(LANG(?title) = "en")
  OPTIONAL { ?a wdt:P26 ?inc }
  OPTIONAL { ?a wdt:P29 ?ar . ?ar rdfs:label ?artist FILTER(LANG(?artist) = "en") }
  OPTIONAL { ?a wdt:P48 ?tg }
  OPTIONAL { ?a wdt:P54 ?lic . ?lic rdfs:label ?licl FILTER(LANG(?licl) = "en") }
} GROUP BY ?a ?title`

/** Every artwork's record, fetched once. */
function artbaseRead(): Promise<ArtbaseRecord[]> {
  artbaseRecords ??= (async () => {
    const url = `${ARTBASE_SPARQL}?query=${encodeURIComponent(ARTBASE_QUERY)}`
    const res = await get(url, { accept: 'application/sparql-results+json' }, true, 60_000)
    if (!res.ok) throw new Error(`the ArtBase's query service answered ${res.status}`)
    const d = (await res.json()) as { results?: { bindings?: Record<string, { value: string }>[] } }
    return (d.results?.bindings ?? []).flatMap((b) => {
      const id = /\/entity\/(Q\d+)$/.exec(b.a?.value ?? '')?.[1]
      if (!id || !b.title?.value) return []
      return [{ id, title: b.title.value, artists: (b.artists?.value ?? '').split('|').filter(Boolean), year: Number(b.year?.value.slice(0, 4)) || undefined, tags: b.tags?.value ?? '', licence: b.licence?.value }]
    })
  })().catch((err: Error) => {
    artbaseRecords = null
    throw err
  })
  return artbaseRecords
}

/** A record's words, for matching whole words: "glitch" finds "Glitchometry", "art" doesn't find "party". */
const tokens = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
const hasWord = (ts: string[], w: string) => ts.some((t) => t.startsWith(stem(w)))

/**
 * The ArtBase's artworks whose title, artists or tags have the search's
 * words, best first. A word counts by how rare it is in the ArtBase (one on
 * every other record, like the tag "historical", counts for almost nothing),
 * and twice in the title; an artwork needs at least one word found on fewer
 * than 2 in 100 records.
 */
export async function searchArtbase(q: string, n: number): Promise<Item[]> {
  const words = [...new Set(q.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)))]
  if (!words.length) return []
  const records = await artbaseRead()
  // the address is the query itself: open it to get every record the words were matched against
  const h = hit('rhizome artbase', q, `${ARTBASE_SPARQL}?query=${encodeURIComponent(ARTBASE_QUERY)}`)
  const read = records.map((r) => ({ r, title: tokens(r.title), rest: tokens(`${r.artists.join(' ')} ${r.tags}`) }))
  const rare = new Map(words.map((w) => [w, read.filter((x) => hasWord(x.title, w) || hasWord(x.rest, w)).length]))
  const weight = (w: string) => Math.log(records.length / (1 + rare.get(w)!))
  return read
    .map((x) => {
      const has = words.filter((w) => hasWord(x.title, w) || hasWord(x.rest, w))
      return { r: x.r, has, score: has.reduce((k, w) => k + weight(w) * (hasWord(x.title, w) ? 2 : 1), 0) }
    })
    .filter((x) => x.has.some((w) => rare.get(w)! < records.length * 0.02))
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map(({ r }) => {
      const record = [`artwork${r.artists.length ? ` by ${r.artists.join(', ')}` : ''}${r.year ? `, ${r.year}` : ''}`, r.tags && `tags: ${r.tags}`, `licence: ${r.licence ?? 'none stated (copyrighted to its artists)'}`].filter(Boolean).join('; ')
      return item({
        title: r.title,
        abstract: record,
        authors: r.artists,
        year: r.year,
        venue: 'Rhizome ArtBase',
        url: `https://artbase.rhizome.org/wiki/${r.id}`,
        artbase: r.id,
        licence: r.licence ?? 'none stated (copyrighted to its artists)',
        kind: 'artwork',
        sources: ['rhizome artbase'],
        found: [`artbase: ${q}`],
        labels: ['Rhizome ArtBase: Art'],
        hits: [h],
      })
    })
}

/* ---------- the creative arts: the media art archives in Europeana ---------- */

/**
 * Europeana (europeana.eu) gathers the records of Europe's archives and
 * museums, and offers them to scripts: its Search and Record APIs, free with
 * a key of your own. Every record's metadata is CC0 (Europeana's terms); the
 * picture or media each record points to has its own licence, kept on the
 * item. Its personal keys are confidential and one per program, so the engine
 * carries none: you request yours (papers keys) and it stays on your Mac.
 *
 * Searched here: only the media art archives among its providers, checked on
 * 3 December 2026: Ars Electronica (its archive: 10,620 records, photographs
 * of works, the artists in the title), transmediale (92) and the Inter Media
 * Art Institute, Düsseldorf (1,017: video art). The Digital Art and Culture
 * Archive Düsseldorf, despite its name, holds decorative arts, so it is left
 * out. Each item links to its record's page at the archive (Europeana's
 * edmIsShownAt), and is confirmed in Europeana's Record API.
 */
export const EUROPEANA_API = 'https://api.europeana.eu/record/v2'
export const EUROPEANA_PROVIDERS = ['Ars Electronica', 'Transmediale festival', 'The Inter Media Art Institute']
export const EUROPEANA_TERMS = 'Europeana: metadata CC0; each picture or media as its record states (europeana.eu/rights)'

interface EuropeanaRecord {
  id: string
  guid?: string
  title?: string[]
  dcTitleLangAware?: Record<string, string[]>
  dcDescription?: string[]
  dcDescriptionLangAware?: Record<string, string[]>
  dcCreator?: string[]
  dcContributor?: string[]
  edmAgentLabel?: { def: string }[]
  year?: string[]
  edmTimespan?: string[]
  edmIsShownAt?: string[]
  rights?: string[]
  dataProvider?: string[]
  dcTypeLangAware?: Record<string, string[]>
}

/** A rights statement's address, as words: http://creativecommons.org/licenses/by-nc/4.0/ → CC BY-NC 4.0. */
export function rightsWords(url: string | undefined) {
  if (!url) return 'none stated'
  const cc = /creativecommons\.org\/licenses\/([a-z-]+)\/([\d.]+)/i.exec(url)
  if (cc) return `CC ${cc[1].toUpperCase()} ${cc[2]}`
  if (/publicdomain\/zero/i.test(url)) return 'CC0'
  if (/publicdomain\/mark/i.test(url)) return 'Public Domain Mark'
  const rs = /rightsstatements\.org\/vocab\/([A-Za-z-]+)\//.exec(url)?.[1]
  const RS: Record<string, string> = { InC: 'In Copyright', 'InC-EDU': 'In Copyright, educational use permitted', 'InC-NC': 'In Copyright, non-commercial use permitted', NoC: 'No Copyright', 'NoC-NC': 'No Copyright, non-commercial use only', CNE: 'Copyright Not Evaluated', UND: 'Copyright Undetermined' }
  return rs ? (RS[rs] ?? rs) : url
}

const isAddress = (s: string) => /^https?:\/\//.test(s)
const langPick = (x: Record<string, string[]> | undefined) => (x ? (x.en ?? x.def ?? Object.values(x)[0]) : undefined)

/**
 * A record, as an item. The artists, in the record's order of trust: its
 * creators as written; its contributors (Ars Electronica's prize records name
 * the artists there); the names Europeana gives a creator recorded as an
 * address (the Inter Media Art Institute's); and last, Ars Electronica's
 * titles, "Work / Name (AT), Name (DE)".
 */
function fromEuropeana(r: EuropeanaRecord, q: string, h: Hit): Item | null {
  let title = plain(langPick(r.dcTitleLangAware)?.[0] ?? r.title?.[0] ?? '')
  if (!title) return null
  const provider = r.dataProvider?.[0] ?? 'Europeana'
  const named = (xs: string[] | undefined) => [...new Set((xs ?? []).filter((c) => c && !isAddress(c)).map((c) => c.replace(/^[^:]{1,30}:\s*/, '').trim()))]
  let authors = named(r.dcCreator)
  if (!authors.length) authors = named(r.dcContributor)
  if (!authors.length && r.dcCreator?.some(isAddress)) authors = named((r.edmAgentLabel ?? []).map((a) => a.def)).slice(0, 1)
  // Ars Electronica: "Marble Maze / Fox-Assembly (DE), Tobias Fox (DE)"; only when the part after the slash is names, each with a country, and the part before is a title alone (not "Work Name (CN) / Work Name (CN)", two works in one picture)
  const credit = /^(.*\S)\s+\/\s+((?:[^,()]+\([A-Z]{2}(?:\/[A-Z]{2})*\)(?:,\s*|\s+and\s+|$))+)$/.exec(title)
  if (credit && !/\([A-Z]{2}\)\s*$/.test(credit[1])) {
    title = credit[1]
    if (!authors.length) authors = [...credit[2].matchAll(/([^,()]+?)\s*\([A-Z]{2}(?:\/[A-Z]{2})*\)/g)].map((m) => m[1].replace(/^\s*and\s+/, '').replace(/^[^:]+:\s*/, '').trim())
  }
  // its year, or the date Ars Electronica gives the record (#2023-07-21)
  const year = Number(r.year?.[0]) || Number(r.edmTimespan?.map((t) => /^#(\d{4})/.exec(t)?.[1]).find(Boolean)) || undefined
  const about = plain(langPick(r.dcDescriptionLangAware)?.[0] ?? r.dcDescription?.[0] ?? '')
  const licence = `the record CC0 (Europeana); its picture or media ${rightsWords(r.rights?.[0])}`
  const record = `${provider}${authors.length ? `: ${authors.join(', ')}` : ''}${year ? `, ${year}` : ''}`
  return item({
    title,
    abstract: [about, `record: ${record}; Europeana ${r.id}`].filter(Boolean).join('\n'),
    authors,
    year,
    venue: provider,
    url: r.edmIsShownAt?.[0] ?? `https://www.europeana.eu/item${r.id}`,
    europeana: r.id,
    type: langPick(r.dcTypeLangAware)?.[0],
    licence,
    kind: 'artwork',
    sources: ['europeana'],
    found: [`europeana: ${q}`],
    labels: ['Europeana: Art'],
    ...(about && { quotes: [{ text: about.slice(0, 300), where: `its record's description, ${provider} through Europeana: https://www.europeana.eu/item${r.id}` }] }),
    hits: [h],
  })
}

/**
 * The media art archives' records in Europeana with the search's words: all
 * of them first, and when that finds nothing, any of them. Europeana ranks
 * them. A work photographed several times is one item (its first record).
 */
export async function searchEuropeana(q: string, n: number, key: string | undefined): Promise<Item[]> {
  if (!key) throw new Error('needs your own free Europeana key (papers keys)')
  const words = [...new Set(q.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)))]
  if (!words.length) return []
  const providers = EUROPEANA_PROVIDERS.map((p) => `"${p}"`).join(' OR ')
  for (const join of [' AND ', ' OR ']) {
    const url = `${EUROPEANA_API}/search.json?wskey=${encodeURIComponent(key)}&query=${encodeURIComponent(words.join(join))}&qf=${encodeURIComponent(`DATA_PROVIDER:(${providers})`)}&rows=${Math.min(100, n * 3)}&profile=rich`
    await paced('api.europeana.eu', 300)
    const res = await get(url)
    if (res.status === 401 || res.status === 403) throw new Error(`Europeana refused the key (${res.status}); check it with papers keys`)
    if (!res.ok) throw new Error(`Europeana answered ${res.status}`)
    const d = (await res.json()) as { items?: EuropeanaRecord[] }
    if (!d.items?.length && join === ' AND ' && words.length > 1) continue
    const h = hit('europeana', q, url)
    const seen = new Set<string>()
    return (d.items ?? [])
      .map((r) => fromEuropeana(r, q, h))
      .filter((x): x is Item => !!x && !seen.has(`${x.venue}|${normTitle(x.title)}`) && !!seen.add(`${x.venue}|${normTitle(x.title)}`))
      .slice(0, n)
  }
  return []
}

/* ---------- archives closed to scripts: search them yourself ---------- */

/**
 * Archives the engine never fetches from, not even to check a link, because
 * they refuse scripts or their terms forbid them (checked 3 December 2026).
 * Where an archive has real research value and a search a person can open,
 * the reading list gives a link for each of the engine's searches; you open
 * it in your browser, and add what you find with papers add --url.
 *
 * The Archive of Digital Art's own search address can't be read by a script
 * (its robots.txt forbids every robot), so its link is a web search of its
 * pages (DuckDuckGo, which keeps no record of you). The same for Rhizome's own
 * site (rhizome.org: its writing, since 1996), which answers scripts with a
 * Cloudflare check. Media Art Xploration runs WordPress, whose search is ?s=.
 * Not given a link: the Thoma Foundation (its terms forbid linking to any
 * page but its home page without written consent), Radiance (any use needs a
 * written agreement; it has no search page), the AURORA ARchive (it didn't
 * answer), ArtStation (a commercial portfolio site, not an archive) and CIFRA
 * (a streaming platform and marketplace for digital art, with accounts).
 *
 * StoryCorps (checked 16 December 2026) is an archive of recorded
 * conversations, not of art: its terms of use (section IV) bar automated tools
 * that collect information, and its robots.txt says no to training AI models.
 * Its search is ?s=.
 *
 * Collections of people's own accounts of illness and care (checked 16–17
 * December 2026), offered when a research asks for them (papers search
 * --accounts). None is fetched by a script; each link is a web search of its
 * pages, for a person to open:
 * - HEXI, Health Experience Insights (University of Oxford): research
 *   interviews by condition, with clips and transcripts. Its own search only
 *   returns its home page. Its terms (Ownership, Liability and Use) keep the
 *   copyright with the University and forbid storing personal data from it.
 * - Health Experiences USA, one of the country sites of Health Experiences
 *   International, which use the same interview methods.
 * - Care Opinion (United Kingdom): stories people post about their care, with
 *   services' replies. It refused every attempt to open it, by script or
 *   browser; its stories are reported to be CC BY-NC-SA 4.0, bulk access by
 *   subscription (not confirmed).
 * - Oral histories at the University of Leicester (EMOHA), including the
 *   Silent Archive (menopause, 2020–2021).
 */
export interface ClosedArchive {
  name: string
  host: RegExp
  why: string
  /** what the link is: its own search, or a web search of its pages */
  how?: string
  search?: (q: string) => string
  /** not an art archive: what you add from it isn't labelled Art */
  notArt?: true
  /** only its search refuses scripts: its item pages can be opened and checked (JSTOR's /stable/ pages) */
  pagesOpen?: true
}
const webSearch = (site: string) => (q: string) => `https://duckduckgo.com/?q=${encodeURIComponent(`site:${site} ${q}`)}`
export const CLOSED: ClosedArchive[] = [
  { name: 'the Archive of Digital Art (ADA)', host: /(^|\.)digitalartarchive\.at$/, why: 'its robots.txt forbids every robot', how: 'a web search of its pages', search: webSearch('digitalartarchive.at') },
  { name: 'Media Art Xploration', host: /(^|\.)mediaartexploration\.org$/, why: 'its terms forbid any robot', how: 'its own search', search: (q) => `https://mediaartexploration.org/?s=${encodeURIComponent(q)}` },
  { name: "Rhizome's own site (its writing since 1996)", host: /^(www\.)?rhizome\.org$/, why: 'it answers scripts with a Cloudflare check', how: 'a web search of its pages', search: webSearch('rhizome.org') },
  { name: 'JSTOR', host: /(^|\.)jstor\.org$/, why: 'its robots.txt forbids scripts its search', how: 'its own search; a full text needs your library’s login', search: (q) => `https://www.jstor.org/action/doBasicSearch?Query=${encodeURIComponent(q)}`, notArt: true, pagesOpen: true },
  { name: 'the StoryCorps Archive', host: /(^|\.)storycorps\.org$/, why: 'its terms bar automated tools that collect information', how: 'its own search', search: (q) => `https://archive.storycorps.org/?s=${encodeURIComponent(q)}`, notArt: true },
  { name: 'Care Opinion', host: /(^|\.)careopinion\.org\.uk$/, why: 'it refuses scripts', notArt: true },
  { name: 'ArtStation', host: /(^|\.)artstation\.com$/, why: 'it refuses scripts (403)' },
  { name: 'CIFRA', host: /(^|\.)cifra\.com$/, why: 'it answers scripts with a bot challenge' },
]
/** A collection of people's own accounts of illness and care: searched by a person, never by a script (papers search --accounts). */
export interface AccountsCollection {
  name: string
  /** what the link is */
  how: string
  search: (q: string) => string
  /** what it holds, and what it can and can't show */
  about: string
  /** its conditions of use, as read on its own pages */
  terms: string
}
const siteSearch = (site: string) => (q: string) => `https://duckduckgo.com/?q=${encodeURIComponent(`site:${site} ${q}`)}`
export const ACCOUNTS: AccountsCollection[] = [
  { name: 'HEXI, Health Experience Insights (University of Oxford)', how: 'a web search of its pages (its own search gives no results page)', search: siteSearch('hexi.ox.ac.uk'), about: 'research interviews sorted by condition, with clips and transcripts; people volunteered and researchers chose the clips, so it shows experiences, not how common they are', terms: 'the University holds the copyright; its terms forbid storing personal data from the site: cite and link, ask before you use a clip' },
  { name: 'Health Experiences USA (Health Experiences International)', how: 'a web search of its pages', search: siteSearch('healthexperiencesusa.org'), about: "the same interview methods as HEXI, in the United States; the network's other country sites are at healthexperiencesinternational.org/our-members", terms: 'each country site sets its own; read them before you quote' },
  { name: 'Care Opinion (United Kingdom)', how: 'a web search of its pages (it refuses scripts)', search: siteSearch('careopinion.org.uk'), about: 'stories people post about their own care, where services can reply; it shows what people chose to post, not rates', terms: 'reported to be CC BY-NC-SA 4.0, with bulk access by subscription; not confirmed: check on the site' },
  { name: 'Oral histories at the University of Leicester (EMOHA)', how: 'a web search of its pages', search: siteSearch('le.ac.uk/emoha'), about: 'spoken accounts gathered by the East Midlands Oral History Archive, among them the Silent Archive on menopause (2020–2021)', terms: 'ask the archive before you use a recording' },
]

/** The closed archive an address is at, if it is at one: its link is never fetched. */
export function closedTo(url: string): ClosedArchive | undefined {
  try {
    const host = new URL(url).host
    return CLOSED.find((a) => !a.pagesOpen && a.host.test(host))
  } catch {
    return undefined
  }
}

/* ---------- US patents, by number ---------- */

/**
 * Patent numbers in a text: "Patent No. 661,619", "pat. no. 1,012,345". OCR
 * reads 1 as l, I or |, and 0 as O, so those are read back as digits. The
 * numbers are taken as US ones; a page that doesn't exist on Google Patents
 * is dropped.
 */
export function patentNumbers(text: string): string[] {
  const out = new Set<string>()
  for (const m of text.matchAll(/\bpat(?:ent|\.)?\s*\(?\s*(?:no\.?|number|#)\s*([0-9lI|O]{1,3}(?:[,.][0-9lI|O]{3}){1,2}|[0-9]{5,8})(?![0-9])/gi)) {
    const n = Number(m[1].replace(/[lI|]/g, '1').replace(/O/g, '0').replace(/[,.]/g, ''))
    if (n >= 1 && n < 13_000_000) out.add(`US${n}`)
  }
  return [...out]
}

/** A number as given: US661619, US 661,619, 661619 → US661619. */
export const patentNumber = (given: string) => {
  const n = given.toUpperCase().replace(/[\s,.]/g, '').replace(/^US/, '').replace(/[A-Z]\d?$/, '')
  return /^\d{1,8}$/.test(n) ? `US${Number(n)}` : null
}

/**
 * A US patent's page on Google Patents, fetched by its number: title, dates,
 * inventors, and the start of its description (Google's OCR of the scan).
 * Google's robots.txt forbids automated search there, so nothing is searched:
 * the numbers come from the archives' and newspapers' text, or from you.
 */
export async function fetchPatent(number: string, found: string): Promise<Item | null> {
  for (const kind of ['A', '']) {
    const url = `https://patents.google.com/patent/${number}${kind}/en`
    await paced('patents.google.com', 1200)
    const res = await get(url)
    if (res.status === 404) continue
    if (!res.ok) throw new Error(`Google Patents answered ${res.status}`)
    const html = await res.text()
    const meta = (p: string) => [...html.matchAll(new RegExp(`<meta name="${p}" content="([^"]*)"`, 'g'))].map((m) => plain(m[1]))
    const title = plain(/<title>[^-]*-\s*([\s\S]*?)\s*-\s*Google Patents<\/title>/.exec(html)?.[1] ?? '').replace(/\.$/, '')
    if (!title) return null
    const dates = meta('DC.date')
    const section = (k: string) => plain(new RegExp(`<section itemprop="${k}"[^>]*>([\\s\\S]*?)</section>`).exec(html)?.[1] ?? '').replace(/^(Description|Claims|Abstract)\s*/, '')
    const text = section('abstract') || section('description') || section('claims')
    return item({
      title,
      abstract: text.slice(0, 1500),
      authors: meta('DC.contributor').filter((c) => c && c !== 'Individual'),
      year: Number((dates.at(-1) ?? '').slice(0, 4)) || undefined,
      venue: `US patent ${number.slice(2)}${dates.length > 1 ? `, granted ${dates.at(-1)}` : ''}`,
      url,
      patent: number,
      oa: meta('citation_pdf_url')[0] || url,
      kind: 'patent',
      sources: ['google patents'],
      found: [found],
      labels: ['Google Patents: patent'],
      ...(text && { quotes: [{ text: text.slice(0, 300), where: `the start of the patent's text (Google's OCR of the scan): ${url}` }] }),
      hits: [hit('google patents', `the number ${number}`, url)],
    })
  }
  return null
}

/** A seed that is a web page (an article, a post), by its title and description, so it can be compared with the rest. */
async function pageSeed(url: string): Promise<Item | null> {
  const res = await get(url).catch(() => null)
  if (!res?.ok) return null
  const html = (await res.text()).slice(0, 200_000)
  const meta = (p: string) => new RegExp(`<meta[^>]+(?:property|name)="${p}"[^>]+content="([^"]*)"`, 'i').exec(html)?.[1]
  const title = plain(meta('og:title') ?? tag(html, 'title'))
  if (!title) return null
  return item({ title, abstract: plain(meta('og:description') ?? meta('description') ?? ''), authors: [], url, kind: 'article', sources: ['web page'], found: ['seed'] })
}

/** The seeds, as items to compare with, and (for papers) their references and citations. */
export async function resolveSeeds(given: string[], keys: Keys = {}): Promise<{ seeds: Seed[]; works: OaWork[] }> {
  const seeds: Seed[] = []
  const works: OaWork[] = []
  for (const g of given) {
    const w = await openAlexWork(g, keys)
    if (w) {
      works.push(w)
      seeds.push({ given: g, item: fromOpenAlex(w, 'seed') })
      continue
    }
    const closed = /^https?:\/\//.test(g) ? closedTo(g) : undefined
    if (closed) {
      seeds.push({ given: g, item: null, problem: `${closed.name} refuses scripts (${closed.why}): add it with papers add --url instead` })
      continue
    }
    if (/^https?:\/\//.test(g)) {
      const p = await pageSeed(g)
      seeds.push(p ? { given: g, item: p } : { given: g, item: null, problem: "couldn't read that page" })
    } else seeds.push({ given: g, item: null, problem: 'not a DOI, an arXiv id, an OpenAlex id or a web address' })
  }
  return { seeds, works }
}

/** Follow each paper seed's citations both ways, through OpenAlex. */
export async function followCitations(works: OaWork[], n: number, keys: Keys = {}): Promise<Item[]> {
  const out: Item[] = []
  for (const w of works) out.push(...(await references(w, n, keys)), ...(await citedBy(w, n, keys)))
  return out
}

/**
 * The sources besides scholarship, each its own flag on papers search, each
 * searched with the same searches: the archive's catalogue and full text, the
 * newspapers, media art (Matters in Media Art), Rhizome's ArtBase, the media
 * art archives in Europeana (with your key), and then
 * US patents, whose numbers are read from what the
 * archive and the newspapers found (and from --patent).
 */
export type More = 'archive' | 'newspapers' | 'patents' | 'media-art' | 'artbase' | 'europeana' | 'accounts' | 'jstor'
export async function searchMore(more: More[], queries: string[], per: number, opts: { patents?: string[]; keys?: Keys; say: (s: string) => void; stopped?: () => boolean; log: Searched[] }): Promise<Item[]> {
  const found: Item[] = []
  const run = async (source: string, search: string, job: () => Promise<Item[]>) => {
    if (opts.stopped?.()) throw new Error('stopped')
    searchesMade.splice(0)
    try {
      const xs = await job()
      const h = searchesMade.splice(0)
      opts.log.push({ ...(h[0] ?? {}), source, search, at: h[0]?.at ?? new Date().toISOString(), found: xs.length })
      found.push(...xs)
      return xs.length
    } catch (err) {
      opts.log.push({ source, search, at: new Date().toISOString(), found: 0, error: (err as Error).message })
      throw err
    }
  }
  const each = async (source: string, job: (q: string) => Promise<Item[]>) => {
    let n = 0
    for (const q of queries) {
      try {
        n += await run(source, q, () => job(q))
      } catch (err) {
        if ((err as Error).message === 'stopped') throw err
        opts.say(`    ${source}: ${(err as Error).message}; the rest of its searches are skipped`)
        break
      }
    }
    opts.say(`  ${source.padEnd(17)} ${n} found`)
  }
  if (more.includes('archive')) {
    await each('internet archive', (q) => searchArchive(q, per))
    await each('archive full text', (q) => searchArchiveText(q, per))
  }
  if (more.includes('jstor')) await each('jstor', (q) => searchCrossref(q, per, true))
  if (more.includes('newspapers')) await each('newspapers', (q) => searchNewspapers(q, Math.min(per, 20)))
  if (more.includes('media-art')) await each('media art', (q) => searchMediaArt(q, per))
  if (more.includes('artbase')) await each('rhizome artbase', (q) => searchArtbase(q, per))
  if (more.includes('europeana')) await each('europeana', (q) => searchEuropeana(q, per, opts.keys?.europeana))
  if (more.includes('patents')) {
    // the numbers: given, and read from the archive's and newspapers' passages
    const from = new Map<string, string>()
    for (const n of opts.patents ?? []) from.set(n, 'the number you gave')
    for (const x of found)
      for (const q of [...(x.quotes ?? []).map((q) => q.text), x.abstract])
        for (const n of patentNumbers(q)) if (!from.has(n)) from.set(n, `its number, in "${x.title.slice(0, 80)}" (${x.url})`)
    const numbers = [...from.keys()].slice(0, Math.max(per * 2, (opts.patents ?? []).length))
    let n = 0
    for (const num of numbers) {
      try {
        n += await run('google patents', num, async () => {
          const p = await fetchPatent(num, from.get(num)!)
          return p ? [p] : []
        })
      } catch (err) {
        if ((err as Error).message === 'stopped') throw err
        opts.say(`    google patents: ${(err as Error).message}; the rest are skipped`)
        break
      }
    }
    opts.say(`  ${'us patents'.padEnd(17)} ${n} of ${numbers.length} numbers found${from.size > numbers.length ? ` (${from.size - numbers.length} more numbers not fetched)` : ''}`)
  }
  return found
}

export type SourceName = 'openalex' | 'semantic scholar' | 'arxiv' | 'crossref'
export const SOURCES: SourceName[] = ['openalex', 'semantic scholar', 'arxiv', 'crossref']

export function search(source: SourceName, q: string, n: number, keys: Keys = {}): Promise<Item[]> {
  if (source === 'openalex') return searchOpenAlex(q, n, keys)
  if (source === 'semantic scholar') return searchSemanticScholar(q, n, keys)
  if (source === 'arxiv') return searchArxiv(q, n)
  return searchCrossref(q, n)
}

/* ---------- what the models are asked ---------- */

/** The model writes searches, as a JSON list, and nothing else. */
export const QUERY_SCHEMA = { type: 'object', properties: { queries: { type: 'array', items: { type: 'string' } } }, required: ['queries'] }

/** What each field's searches are written for: the words the writer model is given. */
export const FIELD_WORDS: Record<Field, string> = {
  humanities: 'the humanities and social sciences: history, philosophy, literature, media studies, sociology',
  sciences: 'the sciences: physics, acoustics, physiology, psychology, medicine',
  technology: 'technology: engineering, computer science, inventions and patents',
  arts: 'the arts and media arts: artworks, artists, exhibitions, music, performance, net art, video and sound art',
}

export function queryPrompt(topic: string, seeds: Item[], n: number, field?: Field) {
  return [
    `Write ${n} short search queries (3 to 6 words each) for finding academic papers and articles about this topic in a scholarly search engine.`,
    `Topic: ${topic}`,
    ...(seeds.length ? ['Papers the researcher already knows are relevant:', ...seeds.map((s) => `- ${s.title}`)] : []),
    field
      ? `Write every one of them for finding work in ${FIELD_WORDS[field]}: the words people in that field would use for this topic. Vary them: narrower and wider. Plain keywords, no quotation marks, no names of authors, no years.`
      : 'Vary them: different words for the same idea, narrower and wider, and the fields it touches. Plain keywords, no quotation marks, no names of authors, no years.',
  ].join('\n')
}

/** The judge's standing line: the same for the stock model and a judge trained on the student's decisions. */
export const judgeSystem = (topic: string) => `You judge whether a paper or article is relevant to a research topic. Topic: ${topic}. Keep it only if someone researching this topic should read it. Answer "keep" or "skip", then a colon and one short sentence (under 25 words) saying why.`

export const judgeInput = (x: Pick<Item, 'title' | 'abstract' | 'year' | 'venue'> & { kind?: Item['kind'] }) =>
  `Title: ${x.title}${x.year ? `\nYear: ${x.year}` : ''}${x.venue ? `\nVenue: ${x.venue}` : ''}\n${x.kind === 'book' || x.kind === 'newspaper' ? 'Passages' : x.kind === 'patent' ? 'Text' : x.kind === 'artwork' ? 'Record' : 'Abstract'}: ${x.abstract ? x.abstract.slice(0, 1800) : '(none: only the title is known)'}`

export const DECISION_SCHEMA = { type: 'object', properties: { decision: { type: 'string', enum: ['keep', 'skip'] }, reason: { type: 'string' } }, required: ['decision', 'reason'] }

/** "keep: …" or {"decision": "keep", "reason": "…"} → the decision and its reason; null when it is neither. */
export function parseDecision(text: string): { decision: 'keep' | 'skip'; reason: string } | null {
  try {
    const j = JSON.parse(text) as { decision?: string; reason?: string }
    if (j.decision === 'keep' || j.decision === 'skip') return { decision: j.decision, reason: (j.reason ?? '').trim() }
  } catch {
    // not JSON: a trained judge answers in a line
  }
  const m = /^\s*\**(keep|skip)\**\s*[:.\-–—]?\s*([\s\S]*)$/i.exec(text.replace(/<think>[\s\S]*?<\/think>/g, ''))
  return m ? { decision: m[1].toLowerCase() as 'keep' | 'skip', reason: m[2].trim().split('\n')[0] } : null
}

/** A summary is claims, each with the words it rests on. */
export const SUMMARY_SCHEMA = {
  type: 'object',
  properties: { claims: { type: 'array', items: { type: 'object', properties: { claim: { type: 'string' }, quote: { type: 'string' } }, required: ['claim', 'quote'] } } },
  required: ['claims'],
}

export const summaryPrompt = (topic: string, x: Item, text = x.abstract) =>
  [
    `Summarise what this ${x.kind === 'paper' ? 'paper' : x.kind === 'patent' ? 'patent' : x.kind === 'artwork' ? 'artwork' : 'piece'} offers someone researching: ${topic}.`,
    'Write at most 3 claims. Each claim is one short sentence, with a quote: words copied exactly from the text below that support it. Use only the text below.',
    '',
    `Title: ${x.title}`,
    `Text: ${text}`,
  ].join('\n')

/** A full text cut into passages, each with where it is: "page 4". Pages come from a PDF; a text without pages is cut every ~1,200 characters. */
export function passages(pages: string[], size = 1200): { text: string; where: string }[] {
  const out: { text: string; where: string }[] = []
  pages.forEach((p, i) => {
    const t = p.replace(/\s+/g, ' ').trim()
    for (let at = 0; at < t.length; at += size) out.push({ text: t.slice(at, at + size + 150), where: pages.length > 1 ? `page ${i + 1}` : `characters ${at + 1}–${Math.min(t.length, at + size + 150)}` })
  })
  return out.filter((p) => p.text.length > 80)
}

const squeeze = (s: string) => s.toLowerCase().replace(/[“”"‘’'`]/g, '').replace(/\s+/g, ' ').trim()

/** Keep only the claims whose quote is really in the text: a model can misquote. */
export function checkedClaims(claims: { claim: string; quote: string }[], text: string) {
  const t = squeeze(text)
  return claims.filter((c) => c.claim.trim() && c.quote.trim().length >= 12 && t.includes(squeeze(c.quote)))
}

/** Which passage a quote is in, so a claim can say where: "page 4". */
export const whereIn = (quote: string, ps: { text: string; where: string }[]) => ps.find((p) => squeeze(p.text).includes(squeeze(quote)))?.where

/* ---------- validation: is each claim stated in its quote, and is each record what it says? ---------- */

const plainWords = (s: string) => s.toLowerCase().replace(/[“”"‘’'`]/g, '').replace(/[^a-z0-9%.\s-]/g, ' ').replace(/\s+/g, ' ')
/** Words a claim may not add to its quote: amounts, frequency, comparison, judgement. */
const REACH = /\b(more|less|higher|lower|greater|fewer|most|least|better|worse|under-?funded|over-?represent\w*|under-?represent\w*|disproportionate\w*|compared|lacks?|lacking|significant\w*|often|rarely|majority|minority|always|never)\b/g
/** A claim about what a text leaves out: a quote can't show that. */
const ABSENCE = /\b(does not|doesn't|do not|did not|fails? to|no (information|data|mention))\b/
const COMPARING = /\b(than|versus|vs|compar\w*|differ\w*|ratio)\b/
const CONTENT_STOP = new Set('this that with from have were which their there these those about into than paper study studies research article shows show finds found identifies highlights suggests explores examines discusses provides offers using based among between within other while where women patients'.split(' '))
const stemsOf = (s: string) => new Set(plainWords(s).split(' ').filter((w) => w.length >= 5 && !CONTENT_STOP.has(w)).map((w) => w.slice(0, 6)))

/**
 * The claim checked by rules, a function and not a model: each reason it goes
 * further than its quote. Empty means the rules found nothing. Tested on the
 * endometriosis case study's 108 claims: 19 of the 20 known faults caught, and
 * 31 of the 88 accepted claims held back too (most say more than their quote).
 */
export function claimRules(claim: string, quote: string): string[] {
  const c = plainWords(claim)
  const q = plainWords(quote)
  const why: string[] = []
  const missing = [...new Set((c.match(/\d+(?:\.\d+)?%?/g) ?? []).map((n) => n.replace(/\.$/, '')))].filter((n) => !q.includes(n))
  if (missing.length) why.push(`${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} not in the quote`)
  for (const w of new Set(c.match(REACH) ?? [])) {
    if (w === 'compared' ? COMPARING.test(q) : q.includes(w.slice(0, 5))) continue
    why.push(`"${w}" is not in the quote`)
  }
  if (ABSENCE.test(c)) why.push('it says what the text leaves out, which a quote can\'t show')
  const cs = stemsOf(claim)
  const qs = stemsOf(quote)
  const shared = [...cs].filter((w) => qs.has(w)).length
  if (cs.size && shared / cs.size < 0.34) why.push(`only ${shared} of its ${cs.size} main words are in the quote`)
  return why
}

/** The checker model's instructions: one claim, one quote, nothing else. */
export const CLAIM_CHECK_SYSTEM =
  'You check one claim against one quotation. Answer supported only if a careful reader, given the quotation alone, would agree that every part of the claim is stated in it: the same numbers, the same groups, the same direction of any difference, and nothing about what the text leaves out. Words that go further than the quotation (often, significantly, underfunded, compared to) make it not supported. Answer with JSON: {"verdict": "supported" | "not supported", "why": "one short sentence"}.'
export const CLAIM_CHECK_SCHEMA = { type: 'object', properties: { verdict: { type: 'string', enum: ['supported', 'not supported'] }, why: { type: 'string' } }, required: ['verdict', 'why'] }
export const claimCheckInput = (claim: string, quote: string) => `Claim: ${claim}\nQuotation: "${quote}"`

/**
 * A claim as the reading list may give it: in its own words only if it passed
 * every check, or you said it is right (papers confirm). A reading by anyone
 * can hold a claim back; only yours can let one through that the checks held
 * back, so an AI model's reading (Claude's, in a starter) never does.
 */
export function claimHeld(c: Claim): string | undefined {
  if (c.person?.verdict === 'wrong') return `${c.person.by} said it is wrong${c.person.reason ? `: ${c.person.reason}` : ''}`
  if (c.person?.verdict === 'right' && c.person.by === 'you') return undefined
  if (!c.checked) return 'not checked yet (papers validate)'
  const why = [...c.checked.rules, ...(c.checked.model && c.checked.model.verdict !== 'supported' ? [`${c.checked.model.by}: ${c.checked.model.why}`] : [])]
  return why.length ? why.join('; ') : undefined
}

/** An item's record against Crossref's: the title, the first author's family name and the year. */
export function recordProblems(x: Pick<Item, 'title' | 'authors' | 'year'>, cr: CrossrefWork): string[] {
  const out: string[] = []
  const a = normTitle(x.title)
  const b = normTitle(cr.title?.[0] ?? '')
  const wa = new Set(a.split(' '))
  const wb = b.split(' ').filter(Boolean)
  const overlap = wb.length ? wb.filter((w) => wa.has(w)).length / Math.max(wb.length, wa.size) : 0
  if (!b) out.push('Crossref gives no title')
  else if (a !== b && !a.startsWith(b) && !b.startsWith(a) && overlap < 0.8) out.push(`Crossref's title is "${plain(cr.title?.[0]).slice(0, 120)}"`)
  const family = cr.author?.find((p) => p.sequence === 'first')?.family ?? cr.author?.[0]?.family
  const first = x.authors[0] ? normTitle(x.authors[0]) : ''
  if (family && first && !first.split(' ').includes(normTitle(family).split(' ').at(-1)!)) out.push(`Crossref's first author is ${family}`)
  const years = [cr.issued, cr['published-print'], cr['published-online']].map((d) => d?.['date-parts']?.[0]?.[0]).filter((y): y is number => !!y)
  if (x.year && years.length && !years.some((y) => Math.abs(y - x.year!) <= 1)) out.push(`Crossref's year is ${years[0]}`)
  return out
}

/** Notices Crossref links to a work: errata, corrections, retractions, expressions of concern. */
export const recordUpdates = (cr: CrossrefWork) => (cr['updated-by'] ?? []).map((u) => `${u.label ?? u.type ?? 'an update'}${u.DOI ? ` (https://doi.org/${u.DOI})` : ''}`)

export interface CrossrefWork {
  title?: string[]
  author?: { family?: string; given?: string; sequence?: string }[]
  issued?: { 'date-parts'?: number[][] }
  'published-print'?: { 'date-parts'?: number[][] }
  'published-online'?: { 'date-parts'?: number[][] }
  'updated-by'?: { DOI?: string; type?: string; label?: string }[]
}

/** A page, read for its title: do most of the item's title words appear in it? */
export async function pageNamesTitle(url: string, title: string): Promise<boolean | undefined> {
  try {
    const res = await get(url, {}, false, 15_000)
    if (!res.ok || !/html|text/.test(res.headers.get('content-type') ?? '')) return undefined
    const text = normTitle(plain((await res.text()).slice(0, 600_000)))
    const words = normTitle(title).split(' ').filter((w) => w.length > 3)
    if (!words.length) return undefined
    return words.filter((w) => text.includes(w)).length / words.length >= 0.8
  } catch {
    return undefined
  }
}

/* ---------- what workspace/research/<name>/ holds ---------- */

export interface ResearchManifest {
  name: string
  kind: 'research'
  created: string
  license: string
  inputs: string[]
  command: string[]
  topic: string
  seeds: string[]
  feeds: string[]
  queries: string[]
  /** the field each search was written for, when the searches were written for fields */
  queryFields?: Record<string, Field>
  /** the fields chosen (papers search --fields) */
  fields?: Field[]
  /** the sources searched besides scholarship: archive, newspapers, patents */
  more?: string[]
  /** US patent numbers given (--patent) */
  patents?: string[]
  /** a class: the research folders whose decisions are pooled (papers pool) */
  pooled?: string[]
  /** the ranker, when it isn't nomic-embed-text (papers screen --embed) */
  embed?: string
  /** your library's proxy prefix, for links in the reading list (papers list --proxy); never fetched through */
  proxy?: string
  runs: { at: string; found: number; added: number }[]
}

/** An item in the library: everything ever found for this topic, with the run that first found it. */
export type Seen = Item & { first: string; run: number }

export interface Decision {
  /** similarity to the seeds and topic, 0–1 */
  sim?: number
  /** the screen's answer: by the model, or by similarity alone when it fell below the cut (then similarity is true; older folders say so only by `by` being nomic-embed-text) */
  screen?: { decision: 'keep' | 'skip'; reason: string; by: string; similarity?: true }
  /** the student's own, which wins */
  student?: { decision: 'keep' | 'skip'; reason?: string; at: string }
  /** a second screener's answer, on the same items (papers screen --as second) */
  second?: { decision: 'keep' | 'skip'; reason: string; by: string }
  /** in a class: each student's decision, by their research folder; the pooled one is in student */
  students?: Record<string, 'keep' | 'skip'>
  /** the share of the screener's reading this item took: the field it was read for */
  readFor?: Field
  summary?: Claim[]
  /** the item's record against its registry's (papers validate): Crossref for a DOI */
  record?: { ok: boolean; problems: string[]; updates: string[]; via: string; at: string }
  /** for an item with no DOI: did its page name its title (papers validate) */
  page?: { names: boolean; at: string }
  /** the link checked when the list was made */
  link?: { url: string; status: number; at: string; via?: string }
}

/** A claim from papers summarise, with what papers validate and a person found. */
export interface Claim {
  claim: string
  quote: string
  from: string
  /** papers validate: the rules' reasons it goes further than the quote (none: passed), and the checker model's verdict */
  checked?: { rules: string[]; model?: { by: string; verdict: 'supported' | 'not supported'; why: string }; at: string }
  /** papers confirm: a person read the claim against its quote */
  person?: { verdict: 'right' | 'wrong'; by: string; reason?: string; at: string }
}

export const finalOf = (d: Decision | undefined) => d?.student?.decision ?? d?.screen?.decision

/** Did a model read this item (not skipped by similarity alone)? */
export const modelRead = (d: Decision | undefined) => !!d?.screen && !d.screen.similarity && !/embed/i.test(d.screen.by)

/* ---------- comparing, and the outputs ---------- */

export function cosine(a: number[], b: number[]) {
  let d = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    d += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return d / (Math.sqrt(na * nb) || 1)
}

/** The text an item is compared by (nomic-embed-text wants the task named first; other rankers take the text as it is). */
export const embedText = (x: Pick<Item, 'title' | 'abstract'>, model = 'nomic-embed-text') => `${model.startsWith('nomic-embed-text') ? 'search_document: ' : ''}${x.title}. ${x.abstract.slice(0, 1500)}`
export const embedQuery = (q: string, model = 'nomic-embed-text') => `${model.startsWith('nomic-embed-text') ? 'search_query: ' : ''}${q}`

/**
 * Does a link work outside Variable Machine? A HEAD, or a GET where HEAD is
 * refused. 0 means no answer. Publishers often answer scripts 403 though the
 * page opens in a browser; that is said where it is shown.
 */
export async function checkLink(url: string): Promise<number> {
  // the Library of Congress counts these with its searches: the same pace
  if (/(^|\.)loc\.gov\//.test(new URL(url).host + '/')) await paced('loc.gov', LOC_GAP)
  for (const method of ['HEAD', 'GET']) {
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), 15_000)
    try {
      const res = await fetch(url, { method, redirect: 'follow', headers: { 'user-agent': UA }, signal: ctl.signal })
      res.body?.cancel().catch(() => {})
      if (method === 'HEAD' && (res.status === 405 || res.status === 403 || res.status === 400)) continue
      return res.status
    } catch {
      if (method === 'GET') return 0
    } finally {
      clearTimeout(t)
    }
  }
  return 0
}

/** The link an item is checked and cited by: its DOI, arXiv, patent, archive or newspaper page. */
export const linkOf = (x: Item) => x.url

/** A person's family name, as BibTeX reads it: "Magoun, Alexander B" → Magoun; "Paul Dudley White" → White. */
const family = (name: string) => (name.includes(',') ? name.split(',')[0] : (name.trim().split(/\s+/).pop() ?? '')).trim()

const bibKey = (x: Item, used: Set<string>) => {
  const who = normTitle(x.authors[0] ? family(x.authors[0]) : (x.org ?? 'anon')).replace(/ /g, '') || 'anon'
  const word = normTitle(x.title).split(' ').find((w) => w.length > 3 && !/^\d+$/.test(w)) ?? 'item'
  let k = `${who}${x.year ?? ''}${word}`
  for (let i = 2; used.has(k); i++) k = `${who}${x.year ?? ''}${word}${i}`
  used.add(k)
  return k
}
const bibEsc = (s: string) => s.replace(/[{}\\]/g, '').replace(/([&%$#_])/g, '\\$1')

/** The BibTeX entry type, from what the source says the item is; a paper whose source names no type is an article. */
const BIB_TYPE: Record<string, string> = {
  'journal-article': 'article',
  article: 'article',
  review: 'article',
  letter: 'article',
  editorial: 'article',
  'book-chapter': 'incollection',
  'book-section': 'incollection',
  'reference-entry': 'incollection',
  book: 'book',
  monograph: 'book',
  'edited-book': 'book',
  'reference-book': 'book',
  'proceedings-article': 'inproceedings',
  dissertation: 'phdthesis',
  report: 'techreport',
  preprint: 'misc',
  'posted-content': 'misc',
  dataset: 'misc',
}

/**
 * BibTeX for a list of items, from what the sources said (never from a
 * model): the entry type from the source's own type, the container in the
 * field that type has (journal, booktitle), an organisation as author where
 * no person is named, and the date each link was checked as urldate.
 */
export function bibtex(items: Item[], checked: Record<string, string> = {}) {
  const used = new Set<string>()
  return items
    .map((x) => {
      const preprintOnly = x.venue === 'arXiv' || x.type === 'preprint' || x.type === 'posted-content'
      const kind =
        x.kind === 'paper' ? (preprintOnly ? 'misc' : (BIB_TYPE[x.type ?? ''] ?? 'article')) : x.kind === 'patent' ? 'patent' : x.kind === 'book' ? 'book' : x.kind === 'newspaper' || x.kind === 'artwork' ? 'misc' : 'online'
      const container = kind === 'article' ? 'journal' : kind === 'incollection' || kind === 'inproceedings' ? 'booktitle' : kind === 'book' || kind === 'phdthesis' || kind === 'techreport' || kind === 'patent' ? 'note' : 'howpublished'
      const notes = [
        kind === 'patent' ? x.venue : undefined,
        x.artbase ? `artwork, Rhizome ArtBase ${x.artbase}` : x.europeana ? `artwork record, ${x.venue} through Europeana: https://www.europeana.eu/item${x.europeana}` : x.kind === 'artwork' ? 'artwork' : undefined,
        preprintOnly && x.doi ? 'arXiv preprint; published version at its DOI' : undefined,
        x.licence ? `licence: ${x.licence}` : undefined,
      ].filter(Boolean)
      const f: [string, string | undefined, boolean?][] = [
        ['title', x.title],
        // an organisation goes in double braces, so BibTeX doesn't read it as a first and last name
        ['author', x.authors.length ? x.authors.map(bibEsc).join(' and ') : x.org ? `{${bibEsc(x.org)}}` : undefined, true],
        ['year', x.year ? String(x.year) : undefined],
        [container, kind === 'patent' || (kind === 'misc' && preprintOnly) ? (preprintOnly ? 'arXiv' : undefined) : x.venue],
        ['type', kind === 'patent' ? 'US patent' : undefined],
        ['number', x.patent?.replace(/^US/, '')],
        ['note', notes.length ? notes.join('; ') : undefined],
        ['doi', x.doi],
        ['eprint', x.arxiv],
        ['archivePrefix', x.arxiv ? 'arXiv' : undefined],
        ['url', x.url],
        ['urldate', checked[x.key]?.slice(0, 10)],
      ]
      const seen = new Set<string>()
      return `@${kind}{${bibKey(x, used)},\n${f
        .filter(([k, v]) => v && !seen.has(k) && seen.add(k))
        // identifiers and addresses go in as they are: BibTeX reads them verbatim
        .map(([k, v, raw]) => `  ${k} = {${raw ? v : ['doi', 'url', 'eprint'].includes(k) ? v!.replace(/[{}]/g, '') : bibEsc(v!)}}`)
        .join(',\n')}\n}`
    })
    .join('\n\n')
}

/**
 * A second check for a link that refused a script (a publisher's 403, the
 * Library of Congress, the ArtBase's Cloudflare check, an archive's page in
 * Europeana): the item asked for in
 * its source's own registry. Returns what was found, in words, or nothing.
 */
export async function checkElsewhere(x: Item, keys: Keys = {}): Promise<string | undefined> {
  try {
    if (x.europeana && keys.europeana) {
      const res = await get(`${EUROPEANA_API}${x.europeana}.json?wskey=${encodeURIComponent(keys.europeana)}`, {}, true, 15_000)
      if (res.ok) return `Europeana's Record API has its record ${x.europeana} (from ${x.venue})`
    }
    if (x.doi) {
      const res = await get(`https://api.crossref.org/works/${encodeURIComponent(x.doi)}`, {}, true, 15_000)
      if (res.ok) return `the DOI ${x.doi} is registered: Crossref names it "${plain(((await res.json()) as { message?: { title?: string[] } }).message?.title?.[0] ?? '').slice(0, 80)}"`
      const ra = await get(`https://doi.org/api/handles/${encodeURIComponent(x.doi)}`, {}, true, 15_000)
      if (ra.ok) return `the DOI ${x.doi} is registered (doi.org's handle record)`
    }
    if (x.artbase) {
      const q = `ASK { <https://artbase.rhizome.org/entity/${x.artbase}> <http://www.w3.org/2000/01/rdf-schema#label> ?l }`
      const res = await get(`${ARTBASE_SPARQL}?query=${encodeURIComponent(q)}`, { accept: 'application/sparql-results+json' }, true, 15_000)
      if (res.ok && ((await res.json()) as { boolean?: boolean }).boolean) return `the ArtBase's query service has ${x.artbase}`
    }
    if (/(^|\.)loc\.gov\//.test(new URL(x.url).host + '/')) {
      await paced('loc.gov', LOC_GAP)
      const res = await get(`${x.url}${x.url.includes('?') ? '&' : '?'}fo=json`, {}, false, 30_000)
      if (res.ok) return "the Library of Congress's record of the page answers (its JSON)"
    }
  } catch {
    // no second check: the first one stands
  }
  return undefined
}
