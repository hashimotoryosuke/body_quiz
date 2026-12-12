import { catalog, type AnatomyId, type CatalogItem } from "./catalog"
import {
  KIND_LABEL,
  KINDS,
  REGION_LABEL,
  REGIONS,
  type AnatomyKind,
  type BodyRegion,
} from "./types"

export const STUDY_TRACKS = ["inner", "girdle", "spine"] as const
export type StudyTrack = (typeof STUDY_TRACKS)[number]

export const TRACK_LABEL = {
  inner: "インナー",
  girdle: "肩・股関節",
  spine: "背骨",
} as const satisfies Record<StudyTrack, string>

const TRACK_MEMBERS: Record<StudyTrack, readonly AnatomyId[]> = {
  inner: [
    "transversus-abdominis",
    "multifidus",
    "quadratus-lumborum",
    "iliopsoas",
    "internal-oblique",
    "diaphragm",
    "pelvic-floor",
    "piriformis",
  ],
  girdle: [
    "rotator-cuff",
    "supraspinatus",
    "infraspinatus",
    "teres-minor",
    "subscapularis",
    "rhomboids",
    "levator-scapulae",
    "pectoralis-minor",
    "gluteus-medius",
    "gluteus-minimus",
    "tensor-fasciae-latae",
    "sartorius",
    "piriformis",
    "pectineus",
    "adductor-longus",
    "scapula",
    "clavicle",
    "humerus",
    "hip-bone",
  ],
  spine: [
    "cervical-vertebrae",
    "thoracic-vertebrae",
    "lumbar-vertebrae",
    "sacrum",
    "coccyx",
    "multifidus",
    "erector-spinae",
  ],
}

export function toggleMember<T extends string>(current: readonly T[], value: T): readonly T[] {
  if (current.includes(value)) {
    if (current.length === 1) return current
    return current.filter((item) => item !== value)
  }
  return [...current, value]
}

export function focusRegion(
  current: readonly BodyRegion[],
  region: BodyRegion,
): readonly BodyRegion[] {
  if (current.length === 1 && current[0] === region) return REGIONS
  return [region]
}

export function scopeLabel(args: {
  kinds: readonly AnatomyKind[]
  regions: readonly BodyRegion[]
  track?: StudyTrack | null
}): string {
  const regionText =
    args.regions.length === REGIONS.length
      ? "全身"
      : REGIONS.filter((region) => args.regions.includes(region))
          .map((region) => REGION_LABEL[region])
          .join("・")
  const kindText =
    args.kinds.length === KINDS.length
      ? "筋肉と骨"
      : KINDS.filter((kind) => args.kinds.includes(kind))
          .map((kind) => KIND_LABEL[kind])
          .join("と")
  const base = `${regionText}の${kindText}`
  if (args.track == null) return base
  return `${base}（${TRACK_LABEL[args.track]}）`
}

export function filterCatalog(args: {
  items: readonly CatalogItem[]
  kinds: readonly AnatomyKind[]
  regions: readonly BodyRegion[]
  track?: StudyTrack | null
}): readonly CatalogItem[] {
  const kinds = new Set<AnatomyKind>(args.kinds)
  const regions = new Set<BodyRegion>(args.regions)
  const members = args.track == null ? null : new Set<AnatomyId>(TRACK_MEMBERS[args.track])
  return args.items.filter((item) => {
    if (!kinds.has(item.kind) || !regions.has(item.region)) return false
    if (members === null) return true
    return members.has(item.id)
  })
}

export function reviewIds(args: {
  items: readonly CatalogItem[]
  isReview: (id: AnatomyId) => boolean
}): readonly AnatomyId[] {
  return args.items.filter((item) => args.isReview(item.id)).map((item) => item.id)
}

export const allKinds: readonly AnatomyKind[] = KINDS
export const allRegions: readonly BodyRegion[] = REGIONS
export const fullCatalog: readonly CatalogItem[] = catalog
