import { parseProgress, serializeProgress, type ProgressState } from "./domain/progress"

export type KeyValueStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export type Settings = {
  readonly detailsPinned: boolean
}

const PROGRESS_KEY = "body-quiz.progress.v1"
const SETTINGS_KEY = "body-quiz.settings.v1"

export function loadProgress(store: KeyValueStore): ProgressState {
  return readJson(store, PROGRESS_KEY, parseProgress, { version: 1, byId: {} })
}

export function saveProgress(store: KeyValueStore, state: ProgressState): void {
  writeJson(store, PROGRESS_KEY, serializeProgress(state))
}

export function loadSettings(store: KeyValueStore): Settings {
  return readJson(store, SETTINGS_KEY, parseSettings, { detailsPinned: false })
}

export function saveSettings(store: KeyValueStore, settings: Settings): void {
  writeJson(store, SETTINGS_KEY, settings)
}

export function browserStore(): KeyValueStore {
  try {
    const { localStorage } = window
    const probe = "body-quiz.probe"
    localStorage.setItem(probe, "1")
    localStorage.removeItem(probe)
    return localStorage
  } catch {
    const memory = new Map<string, string>()
    return {
      getItem(key) {
        return memory.get(key) ?? null
      },
      setItem(key, value) {
        memory.set(key, value)
      },
    }
  }
}

function parseSettings(input: unknown): Settings {
  if (!isRecord(input)) return { detailsPinned: false }
  return { detailsPinned: input.detailsPinned === true }
}

function readJson<T>(store: KeyValueStore, key: string, parse: (input: unknown) => T, fallback: T): T {
  try {
    const raw = store.getItem(key)
    if (raw === null) return fallback
    const parsed: unknown = JSON.parse(raw)
    return parse(parsed)
  } catch {
    return fallback
  }
}

function writeJson(store: KeyValueStore, key: string, value: unknown): void {
  try {
    store.setItem(key, JSON.stringify(value))
  } catch {
    return
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}
