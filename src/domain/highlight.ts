import type { AnatomyId } from "./catalog"
import { nodeMatches, type ManifestNode } from "./manifest"
import type { AnatomyKind } from "./types"

export const LAYERS = ["muscle", "bone", "both"] as const
export type LayerMode = (typeof LAYERS)[number]

export type Highlight =
  | { readonly mode: "idle" }
  | { readonly mode: "item"; readonly id: AnatomyId }
  | {
      readonly mode: "roles"
      readonly prime: readonly AnatomyId[]
      readonly stabilizers: readonly AnatomyId[]
      readonly bones: readonly AnatomyId[]
    }

export type Paint = "rest-muscle" | "rest-bone" | "selected" | "prime" | "stabilizer" | "bone-role" | "muted"

export function paintFor(node: ManifestNode, highlight: Highlight): Paint {
  if (highlight.mode === "idle") return node.kind === "bone" ? "rest-bone" : "rest-muscle"
  if (node.clickId === null) return "muted"
  if (highlight.mode === "item") return nodeMatches(node, highlight.id) ? "selected" : "muted"
  if (highlight.prime.some((id) => nodeMatches(node, id))) return "prime"
  if (highlight.stabilizers.some((id) => nodeMatches(node, id))) return "stabilizer"
  if (highlight.bones.some((id) => nodeMatches(node, id))) return "bone-role"
  return "muted"
}

export function layerShows(kind: AnatomyKind, layer: LayerMode, revealBones: boolean): boolean {
  if (kind === "bone") return layer !== "muscle" || revealBones
  return layer !== "bone"
}
