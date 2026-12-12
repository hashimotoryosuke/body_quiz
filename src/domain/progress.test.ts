import { describe, expect, it } from "vitest"
import {
  emptyProgress,
  isReviewItem,
  learnedCount,
  markMastery,
  parseProgress,
  recordAnswer,
  serializeProgress,
  statsFor,
} from "./progress"

describe("progress", () => {
  it("toggles a mastery stamp off when the same stamp is pressed again", () => {
    const learned = markMastery(emptyProgress(), "deltoid", "learned")
    expect(statsFor(learned, "deltoid").mastery).toBe("learned")
    const cleared = markMastery(learned, "deltoid", "learned")
    expect(statsFor(cleared, "deltoid").mastery).toBe("unset")
    expect(cleared.byId.deltoid).toBeUndefined()
  })

  it("keeps quiz misses when the learner clears the stamp", () => {
    const missed = recordAnswer(emptyProgress(), "femur", false)
    const stamped = markMastery(missed, "femur", "learned")
    const cleared = markMastery(stamped, "femur", "learned")
    expect(statsFor(cleared, "femur")).toEqual({ mastery: "unset", correct: 0, missed: 1 })
  })

  it("treats an explicit review stamp and a weak score as review material", () => {
    expect(isReviewItem(undefined)).toBe(false)
    const review = markMastery(emptyProgress(), "scapula", "review")
    expect(isReviewItem(statsFor(review, "scapula"))).toBe(true)
    const weak = recordAnswer(emptyProgress(), "tibia", false)
    expect(isReviewItem(statsFor(weak, "tibia"))).toBe(true)
    const recovered = recordAnswer(recordAnswer(weak, "tibia", true), "tibia", true)
    expect(isReviewItem(statsFor(recovered, "tibia"))).toBe(false)
  })

  it("counts learned items in a deck", () => {
    const state = markMastery(markMastery(emptyProgress(), "ulna", "learned"), "radius", "review")
    expect(learnedCount(state, ["ulna", "radius", "humerus"])).toBe(1)
  })

  it("drops unknown ids and corrupt records at the storage boundary", () => {
    const saved = serializeProgress(
      recordAnswer(markMastery(emptyProgress(), "ribs", "learned"), "ribs", true),
    )
    expect(parseProgress(saved).byId.ribs).toEqual({ mastery: "learned", correct: 1, missed: 0 })
    expect(parseProgress(null)).toEqual(emptyProgress())
    expect(parseProgress([])).toEqual(emptyProgress())
    expect(parseProgress({ version: 2, items: {} })).toEqual(emptyProgress())
    expect(
      parseProgress({
        version: 1,
        items: {
          "not-real": { mastery: "learned", correct: 1, missed: 0 },
          ribs: { mastery: "nope", correct: 1, missed: 0 },
          sacrum: { mastery: "review", correct: -1, missed: 0 },
          sternum: { mastery: "learned", correct: 2, missed: 1 },
        },
      }).byId,
    ).toEqual({ sternum: { mastery: "learned", correct: 2, missed: 1 } })
  })
})
