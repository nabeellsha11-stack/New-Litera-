// The parts of a Hypertext or Interactive Fiction work. The same shape is stored by the backend
// (backend/models/Work.ts). The first node is where reading starts.

export interface StoryNode {
  id: string
  /** The words. A link inside them is written [[what the reader sees|id of the next node]]. */
  text: string
  /** Buttons below the text (Interactive Fiction). */
  choices?: { label: string; to: string }[]
  /** Set on a node that ends the story: the name of that ending. */
  ending?: string
}

export type Piece = string | { label: string; to: string }

const LINK = /\[\[([^|\]]+)\|([^\]]+)\]\]/g

/** Cuts a node's text into plain pieces and links, in reading order. */
export function splitLinks(text: string): Piece[] {
  const pieces: Piece[] = []
  let last = 0
  for (const match of text.matchAll(LINK)) {
    if (match.index > last) pieces.push(text.slice(last, match.index))
    pieces.push({ label: match[1] ?? '', to: match[2] ?? '' })
    last = match.index + match[0].length
  }
  if (last < text.length) pieces.push(text.slice(last))
  return pieces
}

// ---- Writing a story of parts (used by the node editor) ----

/** A part as the editor holds it: the choices are always a list. */
export interface DraftNode {
  id: string
  text: string
  choices: { label: string; to: string }[]
  ending?: string
}

// The same limits as the backend (backend/lib/nodes.ts).
export const NODE_LIMITS = { nodes: 60, id: 30, text: 3000, choices: 6, label: 120, ending: 80 }

/** Turns what a writer types into a part name: lower case, no spaces, no accents ("Suara Hujan!" -> "suara-hujan"). */
export function makeId(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, NODE_LIMITS.id)
    .replace(/-+$/g, '')
}

/** A part name that no other part uses: "bagian", "bagian-2", "bagian-3"... */
export function uniqueId(nodes: DraftNode[], base: string): string {
  const root = makeId(base) || 'bagian'
  const taken = new Set(nodes.map((node) => node.id))
  let id = root
  for (let n = 2; taken.has(id); n++) id = `${root}-${n}`
  return id
}

/** Renames a part and follows every link and choice that pointed to it, so nothing breaks. */
export function renameNode(nodes: DraftNode[], from: string, to: string): DraftNode[] {
  return nodes.map((node) => ({
    ...node,
    id: node.id === from ? to : node.id,
    text: node.text.replace(LINK, (whole, label: string, target: string) => (target === from ? `[[${label}|${to}]]` : whole)),
    choices: node.choices.map((choice) => (choice.to === from ? { ...choice, to } : choice)),
  }))
}

const linksIn = (text: string): string[] => [...text.matchAll(LINK)].map((match) => match[2] ?? '')

/**
 * What still stops a story from being sent, as sentences for the writer. An empty list means it is complete.
 * Keep in step with backend/lib/nodes.ts: the backend is the one that decides when the story is sent.
 */
export function findProblems(nodes: DraftNode[], form: 'hypertext' | 'interactive'): string[] {
  const problems: string[] = []
  if (nodes.length === 0) return ['Tambahkan sedikitnya satu bagian cerita.']
  const ids = new Set(nodes.map((node) => node.id))

  for (const node of nodes) {
    if (!node.text.trim()) problems.push(`Bagian "${node.id}" belum ada isinya.`)
    const links = linksIn(node.text)
    for (const target of links) {
      if (!ids.has(target)) problems.push(`Tautan di bagian "${node.id}" menuju "${target}", yang tidak ada.`)
    }
    for (const choice of node.choices) {
      if (!choice.label.trim()) problems.push(`Ada pilihan tanpa tulisan di bagian "${node.id}".`)
      if (!ids.has(choice.to)) problems.push(`Pilihan "${choice.label || '…'}" di bagian "${node.id}" belum menuju bagian yang ada.`)
    }
    if (!node.ending && links.length === 0 && node.choices.length === 0) {
      problems.push(`Bagian "${node.id}" buntu: beri tautan, pilihan, atau tandai sebagai akhir cerita.`)
    }
  }
  if (form === 'interactive' && !nodes.some((node) => node.ending)) problems.push('Cerita interaktif perlu sedikitnya satu akhir.')

  const reached = new Set<string>()
  const queue = [nodes[0]!.id]
  while (queue.length > 0) {
    const id = queue.shift()!
    if (reached.has(id)) continue
    reached.add(id)
    const node = nodes.find((item) => item.id === id)
    if (!node) continue
    for (const next of [...linksIn(node.text), ...node.choices.map((choice) => choice.to)]) {
      if (ids.has(next) && !reached.has(next)) queue.push(next)
    }
  }
  for (const node of nodes) {
    if (!reached.has(node.id)) problems.push(`Bagian "${node.id}" tidak bisa dicapai dari bagian awal.`)
  }
  return problems
}
