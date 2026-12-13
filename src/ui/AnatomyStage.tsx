import { useEffect, useRef, useState } from "react"
import {
  ACESFilmicToneMapping,
  AmbientLight,
  Box3,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  MOUSE,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Sphere,
  SRGBColorSpace,
  TOUCH,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"
import type { AnatomyId } from "../domain/catalog"
import { layerShows, paintFor, type Highlight, type LayerMode, type Paint } from "../domain/highlight"
import { anatomyManifest, nodeMatches, type CameraDirection, type ManifestNode } from "../domain/manifest"
import { loadAnatomyGeometries, type AnatomyPart } from "./anatomyModel"

export type FrameDirection = CameraDirection | "reset"

export type FrameRequest = {
  readonly token: number
  readonly direction: FrameDirection
  readonly focusIds: readonly AnatomyId[]
}

type AnatomyStageProps = {
  highlight: Highlight
  layer: LayerMode
  superficialOpacity: number
  frame: FrameRequest
  caption: string
  onPick: (id: AnatomyId) => void
}

type StageState = AnatomyStageProps

type RecordedMesh = {
  mesh: Mesh
  node: ManifestNode
  material: MeshStandardMaterial
}

const PAINT_COLOR: Record<Paint, string> = {
  "rest-muscle": "#c4544c",
  "rest-bone": "#f3e6d2",
  selected: "#ff4a2e",
  prime: "#ff3b30",
  stabilizer: "#14a898",
  "bone-role": "#f0a202",
  muted: "#b7aea4",
}

const EMISSIVE: Record<Paint, string> = {
  "rest-muscle": "#000000",
  "rest-bone": "#000000",
  selected: "#ff2d18",
  prime: "#e42316",
  stabilizer: "#0c6e66",
  "bone-role": "#a86b00",
  muted: "#000000",
}

export function AnatomyStage(props: AnatomyStageProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const stateRef = useRef<StageState>(props)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  stateRef.current = props

  useEffect(() => {
    const host = hostRef.current
    if (host === null) return
    let stop = () => {}
    let cancelled = false
    void loadAnatomyGeometries()
      .then((parts) => {
        if (cancelled) return
        stop = mountStage(host, parts, stateRef, () => {
          if (!cancelled) setReady(true)
        })
      })
      .catch(() => {
        if (!cancelled) setError("3Dモデルを読み込めませんでした。")
      })
    return () => {
      cancelled = true
      stop()
    }
  }, [])

  return (
    <div className="stage-host" data-ready={ready ? "true" : "false"} aria-busy={!ready}>
      <div ref={hostRef} className="stage-canvas" role="img" aria-label={props.caption} />
      {error !== null ? <p className="stage-message">{error}</p> : null}
      {error === null && !ready ? <p className="stage-message">3Dモデルを読み込んでいます</p> : null}
    </div>
  )
}

function mountStage(
  host: HTMLDivElement,
  parts: readonly AnatomyPart[],
  stateRef: { current: StageState },
  onReady: () => void,
): () => void {
  const scene = new Scene()
  const camera = new PerspectiveCamera(32, 1, 0.02, 40)
  camera.position.set(0.4, 1.15, 2.6)
  const renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" })
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.setClearColor("#241c17")
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.domElement.className = "stage-gl"
  host.appendChild(renderer.domElement)

  scene.add(new AmbientLight("#fff6ee", 0.38))
  scene.add(new HemisphereLight("#fff3e8", "#3d2c24", 0.72))
  const key = new DirectionalLight("#fff9f4", 1.5)
  key.position.set(1.5, 3.4, 2.2)
  scene.add(key)
  const fill = new DirectionalLight("#d5e2f0", 0.42)
  fill.position.set(-2.6, 1.8, 1.4)
  scene.add(fill)
  const rim = new DirectionalLight("#ffd7b0", 0.62)
  rim.position.set(-0.4, 2.4, -2.8)
  scene.add(rim)

  const byName = new Map(anatomyManifest.nodes.map((node) => [node.name, node]))
  const records: RecordedMesh[] = []
  for (const part of parts) {
    const node = byName.get(part.name)
    if (node === undefined) continue
    const material = new MeshStandardMaterial({
      color: PAINT_COLOR["rest-muscle"],
      roughness: 0.58,
      metalness: 0.03,
      side: DoubleSide,
    })
    const mesh = new Mesh(part.geometry, material)
    mesh.name = part.name
    scene.add(mesh)
    records.push({ mesh, node, material })
  }

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.rotateSpeed = 0.85
  controls.zoomSpeed = 0.85
  controls.panSpeed = 0.7
  controls.target.set(0, 0.9, 0)
  controls.mouseButtons = { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }
  controls.touches = { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN }

  const goalPos = new Vector3()
  const goalTarget = new Vector3()
  const raycaster = new Raycaster()
  const pointer = new Vector2()
  let seenToken = -1
  let animating = false
  let readySent = false
  let downX = 0
  let downY = 0
  let dragged = false

  const onStart = () => {
    animating = false
  }
  controls.addEventListener("start", onStart)

  const onPointerDown = (event: PointerEvent) => {
    downX = event.clientX
    downY = event.clientY
    dragged = false
  }
  const onPointerMove = (event: PointerEvent) => {
    if (event.buttons === 0) return
    if (Math.hypot(event.clientX - downX, event.clientY - downY) > 5) dragged = true
  }
  const pick = (event: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, camera)
    const hits = raycaster.intersectObjects(records.map((record) => record.mesh), false)
    const hit = hits.find((item) => item.object.visible)
    if (hit === undefined) return
    const node = byName.get(hit.object.name)
    if (node?.clickId == null) return
    stateRef.current.onPick(node.clickId)
  }
  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerType === "touch" || dragged) return
    pick(event)
  }
  const releaseTouch = bindTouchScroll(renderer.domElement, controls, {
    onGesture: () => {
      animating = false
    },
    onTap: pick,
  })
  renderer.domElement.addEventListener("pointerdown", onPointerDown)
  renderer.domElement.addEventListener("pointermove", onPointerMove)
  renderer.domElement.addEventListener("pointerup", onPointerUp)

  const resize = () => {
    const width = host.clientWidth
    const height = host.clientHeight
    if (width === 0 || height === 0) return
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.setSize(width, height, false)
  }
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(host)

  let raf = 0
  const tick = () => {
    const current = stateRef.current
    if (current.frame.token !== seenToken) {
      const snap = seenToken === -1
      seenToken = current.frame.token
      place(current.frame, snap)
    }
    if (animating) {
      camera.position.lerp(goalPos, 0.16)
      controls.target.lerp(goalTarget, 0.16)
      if (camera.position.distanceTo(goalPos) < 0.01) animating = false
    }
    applyLook(records, current)
    controls.update()
    renderer.render(scene, camera)
    if (!readySent && host.clientWidth > 0) {
      readySent = true
      onReady()
    }
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)

  return () => {
    cancelAnimationFrame(raf)
    observer.disconnect()
    controls.removeEventListener("start", onStart)
    releaseTouch()
    controls.dispose()
    renderer.domElement.removeEventListener("pointerdown", onPointerDown)
    renderer.domElement.removeEventListener("pointermove", onPointerMove)
    renderer.domElement.removeEventListener("pointerup", onPointerUp)
    for (const record of records) record.material.dispose()
    renderer.dispose()
    renderer.domElement.remove()
  }

  function place(frame: FrameRequest, snap: boolean) {
    const box = new Box3()
    let found = false
    for (const record of records) {
      const included =
        frame.focusIds.length === 0 ||
        (record.node.clickId !== null && frame.focusIds.some((id) => nodeMatches(record.node, id)))
      if (!included) continue
      box.expandByObject(record.mesh)
      found = true
    }
    if (!found || box.isEmpty()) {
      box.makeEmpty()
      for (const record of records) box.expandByObject(record.mesh)
    }
    const center = box.getCenter(new Vector3())
    const radius = Math.max(box.getBoundingSphere(new Sphere()).radius, 0.08)
    const fov = (camera.fov * Math.PI) / 180
    const distance = (radius / Math.sin(fov / 2)) * 1.45
    const direction = directionFor(frame.direction).normalize()
    goalTarget.copy(center)
    goalPos.copy(center).addScaledVector(direction, distance)
    controls.minDistance = Math.max(0.08, radius * 0.28)
    controls.maxDistance = distance * 5
    if (snap) {
      camera.position.copy(goalPos)
      controls.target.copy(goalTarget)
      animating = false
      return
    }
    animating = true
  }
}

function applyLook(records: readonly RecordedMesh[], state: StageState) {
  const revealBones = state.superficialOpacity < 0.98
  for (const record of records) {
    const paint = paintFor(record.node, state.highlight)
    const visible = layerShows(record.node.kind, state.layer, revealBones)
    const opacity = opacityFor(record.node, paint, state.superficialOpacity, state.highlight.mode)
    const hot = paint === "selected" || paint === "prime" || paint === "stabilizer" || paint === "bone-role"
    const material = record.material
    material.color.set(PAINT_COLOR[paint])
    material.emissive.set(EMISSIVE[paint])
    material.emissiveIntensity = hot ? 0.48 : 0
    material.roughness = paint === "muted" ? 0.95 : paint === "rest-bone" || paint === "bone-role" ? 0.46 : 0.58
    material.opacity = visible ? opacity : 0
    const transparent = material.opacity < 0.995
    if (material.transparent !== transparent) {
      material.transparent = transparent
      material.needsUpdate = true
    }
    material.depthWrite = visible && opacity > 0.5
    material.polygonOffset = hot
    material.polygonOffsetFactor = hot ? -3 : 0
    material.polygonOffsetUnits = hot ? -3 : 0
    record.mesh.visible = visible && opacity > 0.02
    record.mesh.renderOrder = hot ? 2 : 0
  }
}

function opacityFor(node: ManifestNode, paint: Paint, superficialOpacity: number, mode: Highlight["mode"]): number {
  if (paint === "muted") {
    if (node.depth === "superficial") return Math.min(0.36, superficialOpacity)
    if (node.kind === "bone") return mode === "idle" ? 1 : 0.5
    return 0.4
  }
  if (paint === "rest-muscle" && node.depth === "superficial") return superficialOpacity
  if (paint === "rest-bone") return 1
  return 1
}

function bindTouchScroll(
  canvas: HTMLCanvasElement,
  controls: OrbitControls,
  handlers: { onGesture: () => void; onTap: (event: PointerEvent) => void },
): () => void {
  canvas.style.touchAction = "pan-y"
  const points = new Map<number, { x: number; y: number }>()
  let mode: "pending" | "spin" | "scroll" | "pinch" = "pending"
  let primary = -1
  let originX = 0
  let originY = 0
  let lastX = 0
  let lastY = 0
  let pinch = 0

  const onDown = (event: PointerEvent) => {
    if (event.pointerType !== "touch") return
    points.set(event.pointerId, { x: event.clientX, y: event.clientY })
    event.stopImmediatePropagation()
    if (points.size >= 2) {
      mode = "pinch"
      pinch = fingerSpan(points)
      handlers.onGesture()
      if (canvas.hasPointerCapture(primary)) canvas.releasePointerCapture(primary)
      return
    }
    mode = "pending"
    primary = event.pointerId
    originX = lastX = event.clientX
    originY = lastY = event.clientY
  }

  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== "touch" || !points.has(event.pointerId)) return
    points.set(event.pointerId, { x: event.clientX, y: event.clientY })
    event.stopImmediatePropagation()
    if (mode === "scroll") return
    if (mode === "pinch") {
      const next = fingerSpan(points)
      if (pinch > 0 && next > 0) controls.dollyOut(Math.pow(next / pinch, controls.zoomSpeed))
      pinch = next
      event.preventDefault()
      return
    }
    if (event.pointerId !== primary) return
    const travelX = event.clientX - originX
    const travelY = event.clientY - originY
    if (mode === "pending") {
      if (Math.hypot(travelX, travelY) < 10) return
      if (Math.abs(travelY) > Math.abs(travelX)) {
        mode = "scroll"
        return
      }
      mode = "spin"
      lastX = event.clientX
      lastY = event.clientY
      handlers.onGesture()
      canvas.setPointerCapture(event.pointerId)
    }
    const height = canvas.clientHeight || 1
    const speed = controls.rotateSpeed
    controls.rotateLeft((2 * Math.PI * (event.clientX - lastX) * speed) / height)
    controls.rotateUp((2 * Math.PI * (event.clientY - lastY) * speed) / height)
    lastX = event.clientX
    lastY = event.clientY
    event.preventDefault()
  }

  const onUp = (event: PointerEvent) => {
    if (event.pointerType !== "touch" || !points.has(event.pointerId)) return
    const tapped = mode === "pending" && event.pointerId === primary
    points.delete(event.pointerId)
    event.stopImmediatePropagation()
    if (tapped) handlers.onTap(event)
    if (points.size === 0) mode = "pending"
    else if (points.size === 1) {
      const remaining = [...points][0]
      if (remaining === undefined) return
      const [id, point] = remaining
      mode = "spin"
      primary = id
      originX = lastX = point.x
      originY = lastY = point.y
    }
  }

  canvas.addEventListener("pointerdown", onDown, true)
  canvas.addEventListener("pointermove", onMove, true)
  canvas.addEventListener("pointerup", onUp, true)
  canvas.addEventListener("pointercancel", onUp, true)
  return () => {
    canvas.removeEventListener("pointerdown", onDown, true)
    canvas.removeEventListener("pointermove", onMove, true)
    canvas.removeEventListener("pointerup", onUp, true)
    canvas.removeEventListener("pointercancel", onUp, true)
  }
}

function fingerSpan(points: ReadonlyMap<number, { x: number; y: number }>): number {
  const [first, second] = [...points.values()]
  if (first === undefined || second === undefined) return 0
  return Math.hypot(first.x - second.x, first.y - second.y)
}

function directionFor(direction: FrameDirection): Vector3 {
  switch (direction) {
    case "front":
      return new Vector3(0, 0.22, 1)
    case "back":
      return new Vector3(0, 0.22, -1)
    case "left":
      return new Vector3(1, 0.18, 0.12)
    case "right":
      return new Vector3(-1, 0.18, 0.12)
    case "reset":
      return new Vector3(0.42, 0.3, 1)
  }
}
