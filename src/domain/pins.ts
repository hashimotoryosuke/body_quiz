import type { AnatomyId } from "./catalog"
import type { AnatomyKind, BodySide } from "./types"

export type AnatomyPin = {
  readonly side: BodySide
  readonly x: number
  readonly y: number
}

export const PLATE_ASPECT = {
  muscle: { front: 1275 / 724, back: 1303 / 670 },
  bone: { front: 1695 / 814, back: 1656 / 891 },
} as const satisfies Record<AnatomyKind, Record<BodySide, number>>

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
  supraspinatus: { side: "back", x: 66, y: 20 },
  infraspinatus: { side: "back", x: 70, y: 27 },
  "teres-minor": { side: "back", x: 63, y: 32 },
  subscapularis: { side: "front", x: 72, y: 25 },
  rhomboids: { side: "back", x: 55, y: 26 },
  "levator-scapulae": { side: "back", x: 46, y: 15 },
  "pectoralis-minor": { side: "front", x: 57, y: 23 },
  "rectus-abdominis": { side: "front", x: 50, y: 38 },
  "external-oblique": { side: "front", x: 38, y: 42 },
  "internal-oblique": { side: "front", x: 65, y: 46 },
  "transversus-abdominis": { side: "front", x: 63, y: 40 },
  diaphragm: { side: "front", x: 50, y: 32 },
  "pelvic-floor": { side: "front", x: 48, y: 50 },
  "erector-spinae": { side: "back", x: 53, y: 36 },
  multifidus: { side: "back", x: 48, y: 43 },
  "quadratus-lumborum": { side: "back", x: 38, y: 44 },
  "gluteus-maximus": { side: "back", x: 58, y: 52 },
  "gluteus-medius": { side: "back", x: 40, y: 48 },
  "gluteus-minimus": { side: "back", x: 36, y: 54 },
  "tensor-fasciae-latae": { side: "front", x: 35, y: 51 },
  sartorius: { side: "front", x: 38, y: 67 },
  piriformis: { side: "back", x: 48, y: 50 },
  quadriceps: { side: "front", x: 43, y: 62 },
  hamstrings: { side: "back", x: 58, y: 64 },
  iliopsoas: { side: "front", x: 57, y: 50 },
  gastrocnemius: { side: "back", x: 58, y: 76 },
  "hip-adductors": { side: "front", x: 47, y: 58 },
  pectineus: { side: "front", x: 60, y: 56 },
  "adductor-longus": { side: "front", x: 53, y: 65 },
  clavicle: { side: "front", x: 35, y: 17 },
  scapula: { side: "back", x: 35.8, y: 25.5 },
  humerus: { side: "front", x: 18.5, y: 31 },
  radius: { side: "front", x: 14.3, y: 39 },
  ulna: { side: "front", x: 17.2, y: 47 },
  sternum: { side: "front", x: 46.5, y: 24 },
  ribs: { side: "front", x: 33.5, y: 29 },
  "cervical-vertebrae": { side: "back", x: 49.8, y: 16.5 },
  "thoracic-vertebrae": { side: "back", x: 49.6, y: 33 },
  "lumbar-vertebrae": { side: "back", x: 49.4, y: 41 },
  sacrum: { side: "back", x: 49.2, y: 45.6 },
  coccyx: { side: "back", x: 48, y: 50.2 },
  "hip-bone": { side: "front", x: 37, y: 44 },
  femur: { side: "front", x: 34.8, y: 59 },
  patella: { side: "front", x: 39, y: 69.5 },
  tibia: { side: "front", x: 41, y: 84 },
  fibula: { side: "front", x: 35.8, y: 78 },
} as const satisfies Record<AnatomyId, AnatomyPin>

export function pinFor(id: AnatomyId): AnatomyPin {
  return pins[id]
}

export function pinSeparationPx(args: {
  kind: AnatomyKind
  side: BodySide
  a: AnatomyPin
  b: AnatomyPin
  plateWidth: number
}): number {
  const aspect = PLATE_ASPECT[args.kind][args.side]
  const dx = args.a.x - args.b.x
  const dy = (args.a.y - args.b.y) * aspect
  return (args.plateWidth * Math.hypot(dx, dy)) / 100
}
