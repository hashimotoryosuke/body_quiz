import { BufferGeometry, Float32BufferAttribute, Mesh, type Matrix4 } from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js"

export type AnatomyPart = {
  readonly name: string
  readonly geometry: BufferGeometry
}

let pending: Promise<readonly AnatomyPart[]> | null = null

export function loadAnatomyGeometries(): Promise<readonly AnatomyPart[]> {
  if (pending === null) pending = load()
  return pending
}

function floatGeometry(source: BufferGeometry, matrix: Matrix4): BufferGeometry {
  const geometry = new BufferGeometry()
  const position = source.getAttribute("position")
  const normal = source.getAttribute("normal")
  const positions = new Float32Array(position.count * 3)
  for (let index = 0; index < position.count; index += 1) {
    positions[index * 3] = position.getX(index)
    positions[index * 3 + 1] = position.getY(index)
    positions[index * 3 + 2] = position.getZ(index)
  }
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3))
  if (normal !== undefined) {
    const normals = new Float32Array(normal.count * 3)
    for (let index = 0; index < normal.count; index += 1) {
      normals[index * 3] = normal.getX(index)
      normals[index * 3 + 1] = normal.getY(index)
      normals[index * 3 + 2] = normal.getZ(index)
    }
    geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3))
  }
  const index = source.getIndex()
  if (index !== null) geometry.setIndex(index.clone())
  geometry.applyMatrix4(matrix)
  return geometry
}

function load(): Promise<readonly AnatomyPart[]> {
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  return loader.loadAsync(`${import.meta.env.BASE_URL}models/body.glb`).then((gltf) => {
    gltf.scene.updateMatrixWorld(true)
    const parts: AnatomyPart[] = []
    gltf.scene.traverse((object) => {
      if (!(object instanceof Mesh) || object.name.length === 0) return
      const geometry = floatGeometry(object.geometry, object.matrixWorld)
      parts.push({ name: object.name, geometry })
    })
    return parts
  })
}
