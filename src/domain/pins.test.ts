import { describe, expect, it } from "vitest"
import { catalog } from "./catalog"
import { pinSeparationPx, pins } from "./pins"
import { KINDS, SIDES } from "./types"

describe("pins", () => {
  it("places every muscle and bone on one plate", () => {
    expect(Object.keys(pins)).toHaveLength(catalog.length)
    for (const item of catalog) {
      const pin = pins[item.id]
      expect(pin.side === "front" || pin.side === "back").toBe(true)
      expect(pin.x).toBeGreaterThanOrEqual(8)
      expect(pin.x).toBeLessThanOrEqual(92)
      expect(pin.y).toBeGreaterThanOrEqual(8)
      expect(pin.y).toBeLessThanOrEqual(92)
    }
  })

  it("keeps circles from overlapping on a phone-width plate", () => {
    const plateWidth = 280
    for (const kind of KINDS) {
      for (const side of SIDES) {
        const group = catalog.filter((item) => item.kind === kind && pins[item.id].side === side)
        for (let left = 0; left < group.length; left += 1) {
          for (let right = left + 1; right < group.length; right += 1) {
            const a = group[left]
            const b = group[right]
            if (a === undefined || b === undefined) continue
            const gap = pinSeparationPx({
              kind,
              side,
              a: pins[a.id],
              b: pins[b.id],
              plateWidth,
            })
            expect(gap).toBeGreaterThanOrEqual(22)
          }
        }
      }
    }
  })
})
