import type { AnatomyId } from "./catalog"
import type { BodySide } from "./types"

export type AnatomyPin = {
  readonly side: BodySide
  readonly x: number
  readonly y: number
}

// Percent positions on the cleaned plates. x grows to the viewer's right.
export const pins = {
  "pectoralis-major": { side: "front", x: 39, y: 27 },
  deltoid: { side: "front", x: 30, y: 20 },
  "biceps-brachii": { side: "front", x: 24, y: 33 },
  "triceps-brachii": { side: "back", x: 73, y: 33 },
  "latissimus-dorsi": { side: "back", x: 64, y: 38 },
  trapezius: { side: "back", x: 58, y: 20 },
  "serratus-anterior": { side: "front", x: 64, y: 30 },
  "rotator-cuff": { side: "back", x: 36, y: 24 },
  "rectus-abdominis": { side: "front", x: 50, y: 38 },
  "external-oblique": { side: "front", x: 38, y: 42 },
  "transversus-abdominis": { side: "front", x: 63, y: 40 },
  "erector-spinae": { side: "back", x: 53, y: 36 },
  multifidus: { side: "back", x: 48, y: 43 },
  "quadratus-lumborum": { side: "back", x: 38, y: 44 },
  "gluteus-maximus": { side: "back", x: 58, y: 52 },
  "gluteus-medius": { side: "back", x: 40, y: 48 },
  quadriceps: { side: "front", x: 43, y: 62 },
  hamstrings: { side: "back", x: 58, y: 64 },
  iliopsoas: { side: "front", x: 57, y: 50 },
  gastrocnemius: { side: "back", x: 58, y: 76 },
  "hip-adductors": { side: "front", x: 47, y: 58 },
  clavicle: { side: "front", x: 35, y: 17 },
  scapula: { side: "back", x: 35.8, y: 25.5 },
  humerus: { side: "front", x: 18.5, y: 31 },
  radius: { side: "front", x: 14.3, y: 43 },
  ulna: { side: "front", x: 17.2, y: 43 },
  sternum: { side: "front", x: 46.5, y: 24 },
  ribs: { side: "front", x: 33.5, y: 29 },
  "thoracic-vertebrae": { side: "back", x: 49.6, y: 33 },
  "lumbar-vertebrae": { side: "back", x: 49.4, y: 41 },
  sacrum: { side: "back", x: 49.2, y: 47.5 },
  "hip-bone": { side: "front", x: 37, y: 44 },
  femur: { side: "front", x: 34.8, y: 59 },
  patella: { side: "front", x: 39, y: 69.5 },
  tibia: { side: "front", x: 40.5, y: 81 },
  fibula: { side: "front", x: 36.2, y: 81 },
} as const satisfies Record<AnatomyId, AnatomyPin>

export function pinFor(id: AnatomyId): AnatomyPin {
  return pins[id]
}
