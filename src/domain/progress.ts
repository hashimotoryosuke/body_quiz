import { isAnatomyId, type AnatomyId } from "./catalog"

export type Mastery = "learned" | "review"

export type ItemStats = {
  readonly mastery: Mastery | "unset"
  readonly correct: number
  readonly missed: number
}

export type ProgressState = {
  readonly version: 1
  readonly byId: Readonly<Record<string, ItemStats>>
}

const EMPTY_STATS: ItemStats = { mastery: "unset", correct: 0, missed: 0 }

export function emptyProgress(): ProgressState {
  return { version: 1, byId: {} }
}

export function statsFor(state: ProgressState, id: AnatomyId): ItemStats {
  return state.byId[id] ?? EMPTY_STATS
}

export function isReviewItem(stats: ItemStats | undefined): boolean {
  if (stats === undefined) return false
  if (stats.mastery === "review") return true
  return stats.missed > 0 && stats.missed >= stats.correct
}

export function markMastery(state: ProgressState, id: AnatomyId, mastery: Mastery): ProgressState {
  const current = statsFor(state, id)
  const nextMastery = current.mastery === mastery ? "unset" : mastery
  return writeStats(state, id, { ...current, mastery: nextMastery })
}

export function recordAnswer(state: ProgressState, id: AnatomyId, correct: boolean): ProgressState {
  const current = statsFor(state, id)
  const next: ItemStats = correct
    ? { ...current, correct: current.correct + 1 }
    : { ...current, missed: current.missed + 1 }
  return writeStats(state, id, next)
}

export function learnedCount(state: ProgressState, ids: readonly AnatomyId[]): number {
  return ids.filter((id) => statsFor(state, id).mastery === "learned").length
}

export function serializeProgress(state: ProgressState): {
  version: 1
  items: ProgressState["byId"]
} {
  return { version: 1, items: state.byId }
}

export function parseProgress(input: unknown): ProgressState {
  if (!isRecord(input)) return emptyProgress()
  if (input.version !== 1) return emptyProgress()
  if (!isRecord(input.items)) return emptyProgress()
  const byId: Record<string, ItemStats> = {}
  for (const [key, value] of Object.entries(input.items)) {
    if (!isAnatomyId(key)) continue
    const stats = parseStats(value)
    if (stats === undefined) continue
    byId[key] = stats
  }
  return { version: 1, byId }
}

function writeStats(state: ProgressState, id: AnatomyId, stats: ItemStats): ProgressState {
  if (stats.mastery === "unset" && stats.correct === 0 && stats.missed === 0) {
    const rest: Record<string, ItemStats> = { ...state.byId }
    delete rest[id]
    return { version: 1, byId: rest }
  }
  return { version: 1, byId: { ...state.byId, [id]: stats } }
}

function parseStats(value: unknown): ItemStats | undefined {
  if (!isRecord(value)) return undefined
  const mastery = parseMastery(value.mastery)
  const correct = parseCount(value.correct)
  const missed = parseCount(value.missed)
  if (mastery === undefined || correct === undefined || missed === undefined) return undefined
  return { mastery, correct, missed }
}

function parseMastery(value: unknown): ItemStats["mastery"] | undefined {
  if (value === "unset" || value === "learned" || value === "review") return value
  return undefined
}

function parseCount(value: unknown): number | undefined {
  if (typeof value !== "number") return undefined
  if (!Number.isInteger(value)) return undefined
  if (value < 0 || value > 100_000) return undefined
  return value
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}
