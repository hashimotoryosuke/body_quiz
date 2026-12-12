import { catalog, type AnatomyId, type CatalogItem } from "./catalog"
import {
  KIND_LABEL,
  KINDS,
  REGION_LABEL,
  REGIONS,
  type AnatomyKind,
  type BodyRegion,
} from "./types"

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
  return `${regionText}の${kindText}`
}

export function filterCatalog(args: {
  items: readonly CatalogItem[]
  kinds: readonly AnatomyKind[]
  regions: readonly BodyRegion[]
}): readonly CatalogItem[] {
  const kinds = new Set<AnatomyKind>(args.kinds)
  const regions = new Set<BodyRegion>(args.regions)
  return args.items.filter((item) => kinds.has(item.kind) && regions.has(item.region))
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
