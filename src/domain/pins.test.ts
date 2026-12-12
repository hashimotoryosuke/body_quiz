import { describe, expect, it } from "vitest"
import { catalog } from "./catalog"
import { pins } from "./pins"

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
})
