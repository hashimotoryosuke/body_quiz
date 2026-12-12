import { describe, expect, it } from "vitest"
import { markMastery } from "./domain/progress"
import { loadProgress, loadSettings, saveProgress, saveSettings, type KeyValueStore } from "./storage"

function memoryStore(): KeyValueStore {
  const values = new Map<string, string>()
  return {
    getItem(key) {
      return values.get(key) ?? null
    },
    setItem(key, value) {
      values.set(key, value)
    },
  }
}

describe("storage", () => {
  it("round-trips progress and ignores corrupt JSON", () => {
    const store = memoryStore()
    saveProgress(store, markMastery({ version: 1, byId: {} }, "humerus", "learned"))
    expect(loadProgress(store).byId.humerus?.mastery).toBe("learned")
    store.setItem("body-quiz.progress.v1", "{")
    expect(loadProgress(store).byId).toEqual({})
  })

  it("round-trips the pinned-details setting", () => {
    const store = memoryStore()
    expect(loadSettings(store).detailsPinned).toBe(false)
    saveSettings(store, { detailsPinned: true })
    expect(loadSettings(store).detailsPinned).toBe(true)
    store.setItem("body-quiz.settings.v1", "[]")
    expect(loadSettings(store).detailsPinned).toBe(false)
  })
})
