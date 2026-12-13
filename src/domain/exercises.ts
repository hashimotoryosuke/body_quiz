import type { AnatomyId } from "./catalog"
import type { CameraDirection } from "./manifest"

export const AXES = ["strength", "pilates"] as const
export type PracticeAxis = (typeof AXES)[number]

export const AXIS_LABEL = {
  strength: "筋トレ",
  pilates: "ピラティス",
} as const satisfies Record<PracticeAxis, string>

type ExerciseDraft = {
  readonly id: string
  readonly axis: PracticeAxis
  readonly name: string
  readonly summary: string
  readonly prime: readonly AnatomyId[]
  readonly stabilizers: readonly AnatomyId[]
  readonly bones: readonly AnatomyId[]
  readonly view: CameraDirection
}

export const exercises = [
  {
    id: "squat",
    axis: "strength",
    name: "スクワット",
    summary: "膝と股関節を同時に曲げて立つ。太ももとお尻が主に働き、体幹が骨盤を支える。",
    prime: ["quadriceps", "gluteus-maximus"],
    stabilizers: ["hamstrings", "gluteus-medius", "transversus-abdominis", "erector-spinae"],
    bones: ["femur", "patella", "tibia", "hip-bone", "lumbar-vertebrae"],
    view: "front",
  },
  {
    id: "deadlift",
    axis: "strength",
    name: "デッドリフト",
    summary: "股関節を折ってバーを持ち上げる。背面の筋が体を起こし、広背筋がバーを体に寄せる。",
    prime: ["hamstrings", "gluteus-maximus", "erector-spinae"],
    stabilizers: ["quadriceps", "latissimus-dorsi", "trapezius", "transversus-abdominis", "multifidus"],
    bones: ["hip-bone", "femur", "lumbar-vertebrae", "thoracic-vertebrae", "sacrum"],
    view: "right",
  },
  {
    id: "bench-press",
    axis: "strength",
    name: "ベンチプレス",
    summary: "仰向けでバーを胸から押し上げる。大胸筋が腕を閉じ、上腕三頭筋が押し切る。",
    prime: ["pectoralis-major", "triceps-brachii", "deltoid"],
    stabilizers: ["serratus-anterior", "rotator-cuff"],
    bones: ["humerus", "scapula", "clavicle", "sternum"],
    view: "front",
  },
  {
    id: "lat-pulldown",
    axis: "strength",
    name: "ラットプルダウン",
    summary: "バーを鎖骨の方へ引く。広背筋が肘を腰へ下ろし、肩甲骨が背骨へ寄る。",
    prime: ["latissimus-dorsi"],
    stabilizers: ["biceps-brachii", "rhomboids", "trapezius", "rotator-cuff"],
    bones: ["humerus", "scapula"],
    view: "back",
  },
  {
    id: "hip-thrust",
    axis: "strength",
    name: "ヒップスラスト",
    summary: "肩を台に預け、骨盤を上へ押し出す。大殿筋が股関節を伸ばす。",
    prime: ["gluteus-maximus"],
    stabilizers: ["hamstrings", "gluteus-medius", "transversus-abdominis", "erector-spinae"],
    bones: ["hip-bone", "femur", "sacrum"],
    view: "right",
  },
  {
    id: "roll-up",
    axis: "pilates",
    name: "ロールアップ",
    summary: "仰向けから背骨を一つずつ剥がして座る。腹直筋が体幹を丸め、腸腰筋が脚を支える。",
    prime: ["rectus-abdominis"],
    stabilizers: ["transversus-abdominis", "internal-oblique", "iliopsoas"],
    bones: ["lumbar-vertebrae", "thoracic-vertebrae", "hip-bone"],
    view: "right",
  },
  {
    id: "hundred",
    axis: "pilates",
    name: "ハンドレッド",
    summary: "頭部と脚を浮かせ、腕を上下に打つ。腹横筋が腹圧を保ち、腹直筋が体幹を丸く保つ。",
    prime: ["rectus-abdominis", "transversus-abdominis"],
    stabilizers: ["internal-oblique", "external-oblique", "iliopsoas"],
    bones: ["lumbar-vertebrae", "ribs", "sternum"],
    view: "front",
  },
  {
    id: "shoulder-bridge",
    axis: "pilates",
    name: "ショルダーブリッジ",
    summary: "仰向けで骨盤を持ち上げる。大殿筋とハムストリングスが股関節を伸ばし、背骨は長く並ぶ。",
    prime: ["gluteus-maximus", "hamstrings"],
    stabilizers: ["erector-spinae", "multifidus", "transversus-abdominis"],
    bones: ["hip-bone", "femur", "sacrum", "lumbar-vertebrae"],
    view: "right",
  },
  {
    id: "swan",
    axis: "pilates",
    name: "スワン",
    summary: "うつ伏せで胸を持ち上げる。脊柱起立筋が背骨を反らし、腰だけを折らない。",
    prime: ["erector-spinae"],
    stabilizers: ["gluteus-maximus", "multifidus", "trapezius", "deltoid"],
    bones: ["thoracic-vertebrae", "lumbar-vertebrae", "humerus"],
    view: "right",
  },
  {
    id: "side-kick",
    axis: "pilates",
    name: "サイドキック",
    summary: "横向きで上の脚を前後に振る。中殿筋が骨盤を水平に保ち、体側が体幹を支える。",
    prime: ["gluteus-medius"],
    stabilizers: ["gluteus-minimus", "tensor-fasciae-latae", "quadratus-lumborum", "internal-oblique"],
    bones: ["hip-bone", "femur"],
    view: "left",
  },
] as const satisfies readonly ExerciseDraft[]

export type Exercise = (typeof exercises)[number]
export type ExerciseId = Exercise["id"]

const byId = new Map<ExerciseId, Exercise>(exercises.map((exercise) => [exercise.id, exercise]))

export function exerciseById(id: ExerciseId): Exercise {
  const exercise = byId.get(id)
  if (exercise === undefined) throw new Error(`unknown exercise ${id}`)
  return exercise
}

export function exercisesOn(axis: PracticeAxis): readonly Exercise[] {
  return exercises.filter((exercise) => exercise.axis === axis)
}

export function involvedIds(exercise: Exercise): readonly AnatomyId[] {
  const ids: AnatomyId[] = []
  for (const id of [...exercise.prime, ...exercise.stabilizers, ...exercise.bones]) {
    if (!ids.includes(id)) ids.push(id)
  }
  return ids
}

export function exercisesUsing(id: AnatomyId): readonly Exercise[] {
  return exercises.filter((exercise) => involvedIds(exercise).includes(id))
}
