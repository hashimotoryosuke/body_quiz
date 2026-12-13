import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"
import { catalog } from "./catalog"
import { nodeMatches, nodesFor, parseManifest } from "./manifest"

describe("anatomy manifest", () => {
  it("gives every catalog item at least one real mesh", () => {
    for (const item of catalog) {
      expect(nodesFor(item.id).length).toBeGreaterThan(0)
    }
  })

  it("rejects a manifest that drops a saved id", () => {
    expect(() => parseManifest({ views: {}, nodes: [] })).toThrow(/pectoralis-major/)
  })
})

describe("body glb", () => {
  it("loads every manifest node", async () => {
    const file = readFileSync(new URL("../../public/models/body.glb", import.meta.url))
    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    const gltf = await loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), "")
    const names = new Set<string>()
    gltf.scene.traverse((object) => {
      if (object.name.length > 0) names.add(object.name)
    })
    for (const item of catalog) {
      const nodes = nodesFor(item.id)
      expect(nodes.some((node) => names.has(node.name) && nodeMatches(node, item.id))).toBe(true)
    }
  })
})
