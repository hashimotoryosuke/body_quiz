import { describe, expect, it } from "vitest"
import { catalog, isAnatomyId } from "./catalog"
import { KINDS, REGIONS } from "./types"

const readingPattern = /^[\p{Script=Hiragana}\p{Script=Katakana}ー]+$/u

describe("catalog", () => {
  it("lists the beginner curriculum of muscles and bones", () => {
    expect(catalog).toHaveLength(36)
    expect(catalog.filter((item) => item.kind === "muscle")).toHaveLength(21)
    expect(catalog.filter((item) => item.kind === "bone")).toHaveLength(15)
  })

  it("keeps every region and kind large enough for a four-choice quiz", () => {
    for (const kind of KINDS) {
      for (const region of REGIONS) {
        const count = catalog.filter((item) => item.kind === kind && item.region === region).length
        expect(count).toBeGreaterThanOrEqual(4)
      }
    }
  })

  it("gives each structure one id, one Japanese name, one short role, and unique exercises", () => {
    expect(new Set(catalog.map((item) => item.id)).size).toBe(catalog.length)
    expect(new Set(catalog.map((item) => item.nameJa)).size).toBe(catalog.length)
    expect(new Set(catalog.map((item) => item.roleCue)).size).toBe(catalog.length)
    const exerciseNames = catalog.flatMap((item) => [
      ...item.strength.map((practice) => practice.name),
      ...item.pilates.map((practice) => practice.name),
    ])
    expect(new Set(exerciseNames).size).toBe(exerciseNames.length)
  })

  it("uses a readable furigana and a short quiz cue", () => {
    for (const item of catalog) {
      expect(item.reading).toMatch(readingPattern)
      expect(item.nameEn.length).toBeGreaterThan(2)
      expect(item.location.length).toBeGreaterThan(20)
      expect(item.role.length).toBeGreaterThan(item.roleCue.length)
      expect(item.roleCue.length).toBeLessThanOrEqual(24)
      for (const practice of [...item.strength, ...item.pilates]) {
        expect(practice.name.length).toBeGreaterThan(0)
        expect(practice.how.length).toBeGreaterThan(8)
      }
    }
  })

  it("anchors well-known names", () => {
    const pectoralis = catalog.find((item) => item.id === "pectoralis-major")
    const scapula = catalog.find((item) => item.id === "scapula")
    const transversus = catalog.find((item) => item.id === "transversus-abdominis")
    const fibula = catalog.find((item) => item.id === "fibula")
    expect(pectoralis?.nameJa).toBe("大胸筋")
    expect(pectoralis?.nameEn).toBe("Pectoralis major")
    expect(scapula?.nameEn).toBe("Scapula")
    expect(transversus?.reading).toBe("ふくおうきん")
    expect(fibula?.reading).toBe("ひこつ")
    expect(fibula?.nameJa).toBe("腓骨")
  })

  it("accepts only ids that exist in the catalog", () => {
    expect(isAnatomyId("pectoralis-major")).toBe(true)
    expect(isAnatomyId("not-a-muscle")).toBe(false)
    expect(isAnatomyId("__proto__")).toBe(false)
  })
})
