import { describe, expect, it } from "vitest"
import { isAnatomyId } from "./catalog"
import { exercises, involvedIds } from "./exercises"

const requiredNames = [
  "スクワット",
  "デッドリフト",
  "ベンチプレス",
  "ラットプルダウン",
  "ヒップスラスト",
  "ロールアップ",
  "ハンドレッド",
  "ショルダーブリッジ",
  "スワン",
  "サイドキック",
]

describe("exercises", () => {
  it("lists the strength and pilates cards with catalog ids", () => {
    expect(exercises.map((exercise) => exercise.name)).toEqual(expect.arrayContaining(requiredNames))
    for (const exercise of exercises) {
      expect(exercise.prime.length).toBeGreaterThan(0)
      expect(exercise.bones.length).toBeGreaterThan(0)
      for (const id of involvedIds(exercise)) {
        expect(isAnatomyId(id)).toBe(true)
      }
    }
  })
})
