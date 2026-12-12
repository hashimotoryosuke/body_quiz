import { describe, expect, it } from "vitest"
import { catalog } from "./catalog"
import { filterCatalog, focusRegion, scopeLabel, toggleMember } from "./filters"
import { REGIONS } from "./types"

describe("filters", () => {
  it("keeps the last selected kind or region", () => {
    expect(toggleMember(["muscle"], "muscle")).toEqual(["muscle"])
    expect(toggleMember(["muscle", "bone"], "bone")).toEqual(["muscle"])
    expect(toggleMember(["muscle"], "bone")).toEqual(["muscle", "bone"])
  })

  it("focuses one region from the map and restores all regions on a second press", () => {
    expect(focusRegion(REGIONS, "core")).toEqual(["core"])
    expect(focusRegion(["core"], "core")).toEqual(REGIONS)
    expect(focusRegion(["upper", "lower"], "lower")).toEqual(["lower"])
  })

  it("names the current scope in study order", () => {
  expect(scopeLabel({ kinds: ["muscle", "bone"], regions: ["upper", "core", "lower"] })).toBe(
    "全身の筋肉と骨",
  )
  expect(scopeLabel({ kinds: ["muscle"], regions: ["upper"] })).toBe("上半身の筋肉")
  expect(scopeLabel({ kinds: ["bone"], regions: ["core", "upper"] })).toBe("上半身・体幹の骨")
})

it("returns structures in the requested kind and region", () => {
    const upperMuscles = filterCatalog({
      items: catalog,
      kinds: ["muscle"],
      regions: ["upper"],
    })
    expect(upperMuscles.every((item) => item.kind === "muscle" && item.region === "upper")).toBe(
      true,
    )
    expect(upperMuscles.map((item) => item.id)).toContain("pectoralis-major")
    expect(upperMuscles.map((item) => item.id)).not.toContain("femur")
    expect(upperMuscles.map((item) => item.id)).not.toContain("clavicle")
  })

  it("narrows the deck to one study track", () => {
    const inner = filterCatalog({
      items: catalog,
      kinds: ["muscle", "bone"],
      regions: ["upper", "core", "lower"],
      track: "inner",
    })
    expect(inner.map((item) => item.id)).toContain("transversus-abdominis")
    expect(inner.map((item) => item.id)).toContain("diaphragm")
    expect(inner.map((item) => item.id)).toContain("pelvic-floor")
    expect(inner.map((item) => item.id)).not.toContain("pectoralis-major")
    expect(scopeLabel({ kinds: ["muscle"], regions: ["core"], track: "inner" })).toBe(
      "体幹の筋肉（インナー）",
    )
    const spine = filterCatalog({
      items: catalog,
      kinds: ["bone"],
      regions: ["upper", "core", "lower"],
      track: "spine",
    }).map((item) => item.nameJa)
    expect(spine).toEqual(expect.arrayContaining(["頸椎", "胸椎", "腰椎", "仙骨", "尾骨"]))
  })
})
