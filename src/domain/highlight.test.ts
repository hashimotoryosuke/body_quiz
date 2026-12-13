import { describe, expect, it } from "vitest"
import { paintFor } from "./highlight"
import { anatomyManifest, type ManifestNode } from "./manifest"

const muscle: ManifestNode = {
  name: "sample|superficial",
  clickId: "pectoralis-major",
  also: [],
  kind: "muscle",
  depth: "superficial",
  view: "front",
}

describe("paintFor", () => {
  it("paints only the selected structure and mutes the rest", () => {
    expect(paintFor(muscle, { mode: "idle" })).toBe("rest-muscle")
    expect(paintFor(muscle, { mode: "item", id: "pectoralis-major" })).toBe("selected")
    expect(paintFor(muscle, { mode: "item", id: "deltoid" })).toBe("muted")
  })

  it("colors prime movers, stabilizers, and bones as separate roles", () => {
    const highlight = {
      mode: "roles" as const,
      prime: ["pectoralis-major" as const],
      stabilizers: ["rotator-cuff" as const],
      bones: ["humerus" as const],
    }
    expect(paintFor(muscle, highlight)).toBe("prime")
    const cuff = anatomyManifest.nodes.find((node) => node.clickId === "supraspinatus")
    const humerus = anatomyManifest.nodes.find((node) => node.clickId === "humerus")
    const context = anatomyManifest.nodes.find((node) => node.clickId === null)
    if (cuff === undefined || humerus === undefined || context === undefined) throw new Error("missing nodes")
    expect(paintFor(cuff, highlight)).toBe("stabilizer")
    expect(paintFor(humerus, highlight)).toBe("bone-role")
    expect(paintFor(context, highlight)).toBe("muted")
  })
})
