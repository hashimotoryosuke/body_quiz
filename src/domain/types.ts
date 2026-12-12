export const KINDS = ["muscle", "bone"] as const
export type AnatomyKind = (typeof KINDS)[number]

export const REGIONS = ["upper", "core", "lower"] as const
export type BodyRegion = (typeof REGIONS)[number]

export const SIDES = ["front", "back"] as const
export type BodySide = (typeof SIDES)[number]

export const SIDE_LABEL = {
  front: "前面",
  back: "背面",
} as const satisfies Record<BodySide, string>

export const KIND_LABEL = {
  muscle: "筋肉",
  bone: "骨",
} as const satisfies Record<AnatomyKind, string>

export const REGION_LABEL = {
  upper: "上半身",
  core: "体幹",
  lower: "下半身",
} as const satisfies Record<BodyRegion, string>

export type Practice = {
  readonly name: string
  readonly how: string
}

export type AnatomyItem = {
  readonly id: string
  readonly kind: AnatomyKind
  readonly region: BodyRegion
  readonly nameJa: string
  readonly reading: string
  readonly nameEn: string
  readonly location: string
  readonly role: string
  readonly roleCue: string
  readonly strength: readonly [Practice, ...Practice[]]
  readonly pilates: readonly [Practice, ...Practice[]]
}
