import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { Document, NodeIO } from "@gltf-transform/core"
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions"
import { meshopt } from "@gltf-transform/functions"
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer"
import { CATALOG_IDS, GROUPS, VIEWS } from "./anatomy-groups.mjs"

const root = path.resolve(import.meta.dirname, "..")
const musclesPath = process.argv[2] ?? "/tmp/zanat/kas.glb"
const bonesPath = process.argv[3] ?? "/tmp/zanat/iskelet.glb"
const outDir = path.join(root, "public/models")
const outGlb = path.join(outDir, "body.glb")
const outManifest = path.join(outDir, "manifest.json")

const EXCLUDE = /bursa|fascia|tendon|retinaculum|sheath|aponeurosis|trochlea|ligament/i

const missingViews = CATALOG_IDS.filter((id) => VIEWS[id] === undefined)
if (missingViews.length > 0) throw new Error(`missing views: ${missingViews.join(", ")}`)
const extraViews = Object.keys(VIEWS).filter((id) => !CATALOG_IDS.includes(id))
if (extraViews.length > 0) throw new Error(`unknown views: ${extraViews.join(", ")}`)

const io = new NodeIO()
const sources = [await io.read(musclesPath), await io.read(bonesPath)]
const byName = new Map()

for (const doc of sources) {
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh()
    if (mesh === null) continue
    const name = node.getName()
    if (name.length === 0) continue
    const world = node.getWorldMatrix()
    const normalsMatrix = normalMatrix(world)
    const parts = []
    for (const prim of mesh.listPrimitives()) {
      const mode = prim.getMode()
      if (mode !== 4) continue
      const positionAttr = prim.getAttribute("POSITION")
      if (positionAttr === null) continue
      const srcPos = positionAttr.getArray()
      const srcNrm = prim.getAttribute("NORMAL")?.getArray() ?? null
      const srcIdx = prim.getIndices()?.getArray() ?? null
      const positions = new Float32Array(srcPos.length)
      for (let i = 0; i < srcPos.length; i += 3) {
        const x = srcPos[i] ?? 0
        const y = srcPos[i + 1] ?? 0
        const z = srcPos[i + 2] ?? 0
        positions[i] = world[0] * x + world[4] * y + world[8] * z + world[12]
        positions[i + 1] = world[1] * x + world[5] * y + world[9] * z + world[13]
        positions[i + 2] = world[2] * x + world[6] * y + world[10] * z + world[14]
      }
      const vertexCount = positions.length / 3
      const indices = srcIdx === null ? sequential(vertexCount) : Uint32Array.from(srcIdx)
      const normals = new Float32Array(positions.length)
      if (srcNrm !== null && srcNrm.length === srcPos.length) {
        for (let i = 0; i < srcNrm.length; i += 3) {
          const x = srcNrm[i] ?? 0
          const y = srcNrm[i + 1] ?? 0
          const z = srcNrm[i + 2] ?? 0
          const nx = normalsMatrix[0] * x + normalsMatrix[1] * y + normalsMatrix[2] * z
          const ny = normalsMatrix[3] * x + normalsMatrix[4] * y + normalsMatrix[5] * z
          const nz = normalsMatrix[6] * x + normalsMatrix[7] * y + normalsMatrix[8] * z
          const length = Math.hypot(nx, ny, nz) || 1
          normals[i] = nx / length
          normals[i + 1] = ny / length
          normals[i + 2] = nz / length
        }
      } else {
        fillFlatNormals(positions, indices, normals)
      }
      parts.push({ positions, normals, indices })
    }
    if (parts.length === 0) continue
    const list = byName.get(name) ?? []
    list.push(...parts)
    byName.set(name, list)
  }
}

const claimed = new Set()
const buckets = new Map()

function bucketFor(key, meta) {
  const existing = buckets.get(key)
  if (existing !== undefined) {
    for (const id of meta.also) {
      if (!existing.also.includes(id)) existing.also.push(id)
    }
    return existing
  }
  const created = { ...meta, also: [...meta.also], parts: [] }
  buckets.set(key, created)
  return created
}

function take(name) {
  const parts = byName.get(name)
  if (parts === undefined) return null
  claimed.add(name)
  return parts
}

for (const group of GROUPS) {
  const key = `${group.clickId}|${group.depth}`
  const bucket = bucketFor(key, {
    name: key,
    clickId: group.clickId,
    also: group.also,
    kind: group.depth === "bone" ? "bone" : "muscle",
    depth: group.depth,
    view: VIEWS[group.clickId],
  })
  for (const name of group.names) {
    const parts = take(name)
    if (parts === null) throw new Error(`missing mesh: ${name}`)
    bucket.parts.push(...parts)
  }
}

for (const [name, parts] of byName) {
  if (claimed.has(name) || EXCLUDE.test(name)) continue
  const bone = sources[1] !== undefined && nameLooksLikeBone(name, sources)
  const key = bone ? "context|bone" : "context|muscle"
  const bucket = bucketFor(key, {
    name: key,
    clickId: null,
    also: [],
    kind: bone ? "bone" : "muscle",
    depth: bone ? "bone" : "superficial",
    view: "front",
  })
  bucket.parts.push(...parts)
}

function nameLooksLikeBone(name, docs) {
  const boneDoc = docs[1]
  return boneDoc.getRoot().listNodes().some((node) => node.getName() === name && node.getMesh() !== null)
}

await MeshoptSimplifier.ready
const built = []
for (const bucket of buckets.values()) {
  const merged = concatParts(bucket.parts)
  const simplified = simplify(bucket, merged)
  built.push({ meta: bucket, geometry: simplified })
  const tris = simplified.indices.length / 3
  console.log(`${bucket.name}\ttris=${Math.round(tris)}\tparts=${bucket.parts.length}`)
}

const covered = new Set()
for (const bucket of buckets.values()) {
  if (bucket.clickId !== null) covered.add(bucket.clickId)
  for (const id of bucket.also) covered.add(id)
}
const uncovered = CATALOG_IDS.filter((id) => !covered.has(id))
if (uncovered.length > 0) throw new Error(`uncovered catalog ids: ${uncovered.join(", ")}`)

let min = [Infinity, Infinity, Infinity]
let max = [-Infinity, -Infinity, -Infinity]
for (const item of built) {
  const positions = item.geometry.positions
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i] ?? 0
    const y = positions[i + 1] ?? 0
    const z = positions[i + 2] ?? 0
    min = [Math.min(min[0], x), Math.min(min[1], y), Math.min(min[2], z)]
    max = [Math.max(max[0], x), Math.max(max[1], y), Math.max(max[2], z)]
  }
}
console.log("bounds min", min.map((n) => n.toFixed(3)).join(","))
console.log("bounds max", max.map((n) => n.toFixed(3)).join(","))
for (const name of ["pectoralis-major|superficial", "latissimus-dorsi|superficial", "patella|bone"]) {
  const item = built.find((entry) => entry.meta.name === name)
  if (item === undefined) continue
  const positions = item.geometry.positions
  let x = 0
  let y = 0
  let z = 0
  const count = positions.length / 3
  for (let i = 0; i < positions.length; i += 3) {
    x += positions[i] ?? 0
    y += positions[i + 1] ?? 0
    z += positions[i + 2] ?? 0
  }
  console.log(name, "centroid", (x / count).toFixed(3), (y / count).toFixed(3), (z / count).toFixed(3))
}

const doc = new Document()
const buffer = doc.createBuffer()
const scene = doc.createScene("anatomy")
for (const item of built) {
  const positions = doc.createAccessor().setType("VEC3").setArray(item.geometry.positions).setBuffer(buffer)
  const normals = doc.createAccessor().setType("VEC3").setArray(item.geometry.normals).setBuffer(buffer)
  const indices = doc.createAccessor().setType("SCALAR").setArray(item.geometry.indices).setBuffer(buffer)
  const prim = doc.createPrimitive().setAttribute("POSITION", positions).setAttribute("NORMAL", normals).setIndices(indices)
  const mesh = doc.createMesh(item.meta.name).addPrimitive(prim)
  scene.addChild(doc.createNode(item.meta.name).setMesh(mesh))
}
doc.getRoot().setDefaultScene(scene)

await MeshoptEncoder.ready
doc.createExtension(EXTMeshoptCompression).setRequired(true)
doc.createExtension(KHRMeshQuantization).setRequired(true)
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }))

const writer = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder })
await mkdir(outDir, { recursive: true })
await writer.write(outGlb, doc)

const manifest = {
  views: VIEWS,
  nodes: built.map((item) => ({
    name: item.meta.name,
    clickId: item.meta.clickId,
    also: item.meta.also,
    kind: item.meta.kind,
    depth: item.meta.depth,
    view: item.meta.view,
  })),
}
const manifestText = `${JSON.stringify(manifest)}\n`
await writeFile(outManifest, manifestText)
await writeFile(path.join(root, "src/domain/anatomy.manifest.json"), manifestText)
const { size } = await import("node:fs/promises").then((fs) => fs.stat(outGlb))
console.log(`wrote ${outGlb} ${(size / 1024 / 1024).toFixed(2)} MB`)
console.log(`nodes ${manifest.nodes.length}`)

function sequential(count) {
  const indices = new Uint32Array(count)
  for (let i = 0; i < count; i += 1) indices[i] = i
  return indices
}

function fillFlatNormals(positions, indices, normals) {
  for (let i = 0; i < indices.length; i += 3) {
    const ia = (indices[i] ?? 0) * 3
    const ib = (indices[i + 1] ?? 0) * 3
    const ic = (indices[i + 2] ?? 0) * 3
    const ax = positions[ia] ?? 0
    const ay = positions[ia + 1] ?? 0
    const az = positions[ia + 2] ?? 0
    const bx = positions[ib] ?? 0
    const by = positions[ib + 1] ?? 0
    const bz = positions[ib + 2] ?? 0
    const cx = positions[ic] ?? 0
    const cy = positions[ic + 1] ?? 0
    const cz = positions[ic + 2] ?? 0
    const ux = bx - ax
    const uy = by - ay
    const uz = bz - az
    const vx = cx - ax
    const vy = cy - ay
    const vz = cz - az
    const nx = uy * vz - uz * vy
    const ny = uz * vx - ux * vz
    const nz = ux * vy - uy * vx
    normals[ia] = (normals[ia] ?? 0) + nx
    normals[ia + 1] = (normals[ia + 1] ?? 0) + ny
    normals[ia + 2] = (normals[ia + 2] ?? 0) + nz
    normals[ib] = (normals[ib] ?? 0) + nx
    normals[ib + 1] = (normals[ib + 1] ?? 0) + ny
    normals[ib + 2] = (normals[ib + 2] ?? 0) + nz
    normals[ic] = (normals[ic] ?? 0) + nx
    normals[ic + 1] = (normals[ic + 1] ?? 0) + ny
    normals[ic + 2] = (normals[ic + 2] ?? 0) + nz
  }
  for (let i = 0; i < normals.length; i += 3) {
    const length = Math.hypot(normals[i] ?? 0, normals[i + 1] ?? 0, normals[i + 2] ?? 0) || 1
    normals[i] = (normals[i] ?? 0) / length
    normals[i + 1] = (normals[i + 1] ?? 0) / length
    normals[i + 2] = (normals[i + 2] ?? 0) / length
  }
}

function concatParts(parts) {
  let vertices = 0
  let indices = 0
  for (const part of parts) {
    vertices += part.positions.length / 3
    indices += part.indices.length
  }
  const positions = new Float32Array(vertices * 3)
  const normals = new Float32Array(vertices * 3)
  const index = new Uint32Array(indices)
  let vertexBase = 0
  let indexBase = 0
  for (const part of parts) {
    positions.set(part.positions, vertexBase * 3)
    normals.set(part.normals, vertexBase * 3)
    for (let i = 0; i < part.indices.length; i += 1) {
      index[indexBase + i] = (part.indices[i] ?? 0) + vertexBase
    }
    vertexBase += part.positions.length / 3
    indexBase += part.indices.length
  }
  return { positions, normals, indices: index }
}

function simplify(bucket, geometry) {
  const triangles = geometry.indices.length / 3
  if (triangles < 1500) return geometry
  const context = bucket.clickId === null
  const ratio = context ? 0.42 : bucket.kind === "bone" ? 0.86 : 0.78
  const error = context ? 0.003 : bucket.kind === "bone" ? 0.0004 : 0.0008
  const raw = Math.max(900, Math.floor(geometry.indices.length * ratio))
  const target = raw - (raw % 3)
  const [simplified] = MeshoptSimplifier.simplify(
    geometry.indices,
    geometry.positions,
    3,
    target,
    error,
    ["LockBorder"],
  )
  return compact(simplified, geometry.positions, geometry.normals)
}

function compact(indices, positions, normals) {
  const copy = indices.slice()
  const [remap, unique] = MeshoptSimplifier.compactMesh(copy)
  const missing = 2 ** 32 - 1
  const nextPositions = new Float32Array(unique * 3)
  const nextNormals = new Float32Array(unique * 3)
  for (let old = 0; old < remap.length; old += 1) {
    const next = remap[old]
    if (next === undefined || next === missing) continue
    nextPositions.set(positions.subarray(old * 3, old * 3 + 3), next * 3)
    nextNormals.set(normals.subarray(old * 3, old * 3 + 3), next * 3)
  }
  return { positions: nextPositions, normals: nextNormals, indices: copy }
}

function normalMatrix(m) {
  const a = m[0]
  const b = m[1]
  const c = m[2]
  const d = m[4]
  const e = m[5]
  const f = m[6]
  const g = m[8]
  const h = m[9]
  const i = m[10]
  const A = e * i - f * h
  const B = f * g - d * i
  const C = d * h - e * g
  const D = c * h - b * i
  const E = a * i - c * g
  const F = b * g - a * h
  const G = b * f - c * e
  const H = c * d - a * f
  const I = a * e - b * d
  const det = a * A + b * B + c * C || 1
  const s = 1 / det
  return [A * s, D * s, G * s, B * s, E * s, H * s, C * s, F * s, I * s]
}
