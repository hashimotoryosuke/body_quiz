import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

describe("learning screen", () => {
  it("does not hide answers or link into the quiz", () => {
    const source = readFileSync(new URL("../ui/LearnView.tsx", import.meta.url), "utf8")
    expect(source.includes("答えを見る")).toBe(false)
    expect(source.includes("クイズ")).toBe(false)
  })
})
