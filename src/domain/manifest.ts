import rawManifest from "./anatomy.manifest.json"
import { catalog, isAnatomyId, type AnatomyId } from "./catalog"
import { KINDS, type AnatomyKind } from "./types"

export const DIRECTIONS = ["front", "back", "left", "right"] as const
export type CameraDirection = (typeof DIRECTIONS)[number]

export const VIEW_LABEL = {
  front: "前面",
  back: "背面",
  left: "左側面",
  right: "右側面",
} as const satisfies Record<CameraDirection, string>

export const DEPTHS = ["superficial", "deep", "bone"] as const
export type MeshDepth = (typeof DEPTHS)[number]

export type ManifestNode = {
  readonly name: string
  readonly clickId: AnatomyId | null
  readonly also: readonly AnatomyId[]
  readonly kind: AnatomyKind
  readonly depth: MeshDepth
  readonly view: CameraDirection
}

export type AnatomyManifest = {
  readonly views: Readonly<Record<AnatomyId, CameraDirection>>
  readonly nodes: readonly ManifestNode[]
}

export function parseManifest(input: unknown): AnatomyManifest {
  if (!isRecord(input)) throw new Error("manifest is not an object")
  const views = parseViews(input.views)
  const nodes = parseNodes(input.nodes)
  const names = new Set<string>()
  for (const node of nodes) {
    if (names.has(node.name)) throw new Error(`duplicate node ${node.name}`)
    names.add(node.name)
  }
  return { views, nodes }
}

export const anatomyManifest = parseManifest(rawManifest)

export function viewFor(id: AnatomyId): CameraDirection {
  return anatomyManifest.views[id]
}

export function nodesFor(id: AnatomyId): readonly ManifestNode[] {
  return anatomyManifest.nodes.filter((node) => nodeMatches(node, id))
}

export function nodeMatches(node: ManifestNode, id: AnatomyId): boolean {
  return node.clickId === id || node.also.includes(id)
}

function parseViews(input: unknown): Readonly<Record<AnatomyId, CameraDirection>> {
  if (!isRecord(input)) throw new Error("manifest views are missing")
  const views = {} as Record<AnatomyId, CameraDirection>
  for (const item of catalog) {
    const value = input[item.id]
    if (!isDirection(value)) throw new Error(`missing view for ${item.id}`)
    views[item.id] = value
  }
  return views
}

function parseNodes(input: unknown): readonly ManifestNode[] {
  if (!Array.isArray(input)) throw new Error("manifest nodes are missing")
  return input.map(parseNode)
}

function parseNode(input: unknown): ManifestNode {
  if (!isRecord(input)) throw new Error("manifest node is not an object")
  const name = input.name
  const kind = input.kind
  const depth = input.depth
  const view = input.view
  if (typeof name !== "string" || name.length === 0) throw new Error("manifest node needs a name")
  if (!isKind(kind)) throw new Error(`bad kind on ${name}`)
  if (!isDepth(depth)) throw new Error(`bad depth on ${name}`)
  if (!isDirection(view)) throw new Error(`bad view on ${name}`)
  const clickId = parseClickId(input.clickId, name)
  const also = parseAlso(input.also, name)
  if (clickId !== null) {
    const item = catalog.find((entry) => entry.id === clickId)
    if (item === undefined || item.kind !== kind) throw new Error(`${name} kind does not match ${clickId}`)
  }
  for (const id of also) {
    const item = catalog.find((entry) => entry.id === id)
    if (item === undefined || item.kind !== kind) throw new Error(`${name} also includes ${id}`)
  }
  if (kind === "bone" && depth !== "bone") throw new Error(`${name} bone depth`)
  if (kind === "muscle" && depth === "bone") throw new Error(`${name} muscle depth`)
  return { name, clickId, also, kind, depth, view }
}

function parseClickId(input: unknown, name: string): AnatomyId | null {
  if (input === null) return null
  if (typeof input !== "string" || !isAnatomyId(input)) throw new Error(`bad click id on ${name}`)
  return input
}

function parseAlso(input: unknown, name: string): readonly AnatomyId[] {
  if (!Array.isArray(input)) throw new Error(`bad also list on ${name}`)
  return input.map((value) => {
    if (typeof value !== "string" || !isAnatomyId(value)) throw new Error(`bad also id on ${name}`)
    return value
  })
}

function isDirection(value: unknown): value is CameraDirection {
  return typeof value === "string" && DIRECTIONS.some((direction) => direction === value)
}

function isDepth(value: unknown): value is MeshDepth {
  return typeof value === "string" && DEPTHS.some((depth) => depth === value)
}

function isKind(value: unknown): value is AnatomyKind {
  return typeof value === "string" && KINDS.some((kind) => kind === value)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}
