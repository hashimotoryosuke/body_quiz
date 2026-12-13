import { describe, expect, it } from "vitest"
import { searchAnatomy } from "./search"

describe("searchAnatomy", () => {
  it("matches Japanese names, readings, English names, and exercise names", () => {
    expect(searchAnatomy("スクワット").some((hit) => hit.type === "exercise" && hit.id === "squat")).toBe(true)
    expect(searchAnatomy("だいきょうきん").some((hit) => hit.type === "item" && hit.id === "pectoralis-major")).toBe(true)
    expect(searchAnatomy("ダイキョウキン").some((hit) => hit.type === "item" && hit.id === "pectoralis-major")).toBe(true)
    expect(searchAnatomy("pectoralis").some((hit) => hit.type === "item" && hit.id === "pectoralis-major")).toBe(true)
    expect(searchAnatomy("ラットプルダウン").some((hit) => hit.type === "exercise" && hit.id === "lat-pulldown")).toBe(true)
    expect(searchAnatomy("   ")).toEqual([])
  })
})
