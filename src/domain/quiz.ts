import type { AnatomyId, CatalogItem } from "./catalog"
import { filterCatalog, type StudyTrack } from "./filters"
import { pinFor } from "./pins"
import { KINDS, REGIONS, SIDE_LABEL, KIND_LABEL, type AnatomyKind, type BodyRegion, type Practice } from "./types"

export const QUIZ_ANGLES = [
  "name-from-role",
  "role-from-name",
  "name-from-location",
  "name-from-exercise",
  "exercise-from-name",
  "name-from-plate",
] as const

export type QuizAngle = (typeof QUIZ_ANGLES)[number]

export const QUIZ_COUNTS = [5, 10, 20] as const
export type QuizCount = (typeof QUIZ_COUNTS)[number]

export type QuizSource = "all" | "review"

export type QuizSetup = {
  readonly kinds: readonly AnatomyKind[]
  readonly regions: readonly BodyRegion[]
  readonly track: StudyTrack | null
  readonly source: QuizSource
  readonly count: QuizCount
}

export const defaultQuizSetup: QuizSetup = {
  kinds: KINDS,
  regions: REGIONS,
  track: null,
  source: "all",
  count: 10,
}

export type QuizScope = {
  readonly kinds: readonly AnatomyKind[]
  readonly regions: readonly BodyRegion[]
  readonly track: StudyTrack | null
  readonly source: QuizSource
  readonly count: number
  readonly seed: number
}

export type QuizChoice = {
  readonly id: AnatomyId
  readonly label: string
}

export type QuizQuestion = {
  readonly id: string
  readonly angle: QuizAngle
  readonly prompt: string
  readonly stimulus: string
  readonly choices: readonly [QuizChoice, QuizChoice, QuizChoice, QuizChoice]
  readonly correctChoiceId: AnatomyId
  readonly explanation: string
  readonly subjectId: AnatomyId
  readonly showsPlate: boolean
}

export type QuizResult = {
  readonly question: QuizQuestion
  readonly choiceId: AnatomyId
  readonly correct: boolean
}

export type QuizSession =
  | { readonly phase: "setup" }
  | {
      readonly phase: "question"
      readonly questions: readonly QuizQuestion[]
      readonly index: number
      readonly results: readonly QuizResult[]
    }
  | {
      readonly phase: "feedback"
      readonly questions: readonly QuizQuestion[]
      readonly index: number
      readonly results: readonly QuizResult[]
      readonly pending: QuizResult
    }
  | {
      readonly phase: "summary"
      readonly questions: readonly QuizQuestion[]
      readonly results: readonly QuizResult[]
    }

export type QuizEvent =
  | { readonly type: "start"; readonly questions: readonly QuizQuestion[] }
  | { readonly type: "answer"; readonly choiceId: string }
  | { readonly type: "next" }
  | { readonly type: "retry-missed" }

type TaggedPractice = Practice & { readonly modality: "筋トレ" | "ピラティス" }

type Rng = () => number

export function eligibleItems(args: {
  items: readonly CatalogItem[]
  scope: QuizScope
  isReview: (id: AnatomyId) => boolean
}): readonly CatalogItem[] {
  const scoped = filterCatalog({
    items: args.items,
    kinds: args.scope.kinds,
    regions: args.scope.regions,
    track: args.scope.track,
  })
  if (args.scope.source === "all") return scoped
  return scoped.filter((item) => args.isReview(item.id))
}

export function buildQuiz(args: {
  items: readonly CatalogItem[]
  scope: QuizScope
  isReview: (id: AnatomyId) => boolean
}): readonly QuizQuestion[] {
  if (!Number.isInteger(args.scope.count) || args.scope.count <= 0) return []
  const subjects = eligibleItems(args)
  if (subjects.length === 0) return []
  const rng = mulberry32(args.scope.seed)
  const owners = exerciseOwners(args.items)
  const buckets = new Map<QuizAngle, QuizQuestion[]>()
  for (const angle of QUIZ_ANGLES) buckets.set(angle, [])

  for (const subject of subjects) {
    for (const angle of QUIZ_ANGLES) {
      const question = tryBuild({
        subject,
        angle,
        items: args.items,
        scopeItems: scopePool(args.items, args.scope),
        owners,
        rng,
      })
      if (question === undefined) continue
      buckets.get(angle)?.push(question)
    }
  }

  for (const angle of QUIZ_ANGLES) {
    const list = buckets.get(angle)
    if (list === undefined) continue
    buckets.set(angle, shuffle(list, rng))
  }

  const mixed: QuizQuestion[] = []
  const longest = Math.max(...QUIZ_ANGLES.map((angle) => buckets.get(angle)?.length ?? 0))
  for (let slot = 0; slot < longest; slot += 1) {
    for (const angle of QUIZ_ANGLES) {
      const question = buckets.get(angle)?.[slot]
      if (question !== undefined) mixed.push(question)
    }
  }
  return mixed.slice(0, args.scope.count)
}

export function quizReducer(session: QuizSession, event: QuizEvent): QuizSession {
  switch (event.type) {
    case "start":
      if (event.questions.length === 0) return { phase: "setup" }
      return { phase: "question", questions: event.questions, index: 0, results: [] }
    case "answer":
      return answer(session, event.choiceId)
    case "next":
      return advance(session)
    case "retry-missed":
      return retryMissed(session)
    default: {
      const exhaustive: never = event
      return exhaustive
    }
  }
}

export function scoreOf(results: readonly QuizResult[]): { correct: number; total: number } {
  return {
    correct: results.filter((result) => result.correct).length,
    total: results.length,
  }
}

export function missedQuestions(results: readonly QuizResult[]): readonly QuizQuestion[] {
  return results.filter((result) => !result.correct).map((result) => result.question)
}

function answer(session: QuizSession, choiceId: string): QuizSession {
  if (session.phase !== "question") return session
  const question = session.questions[session.index]
  if (question === undefined) return session
  const choice = question.choices.find((item) => item.id === choiceId)
  if (choice === undefined) return session
  const pending: QuizResult = {
    question,
    choiceId: choice.id,
    correct: choice.id === question.correctChoiceId,
  }
  return {
    phase: "feedback",
    questions: session.questions,
    index: session.index,
    results: session.results,
    pending,
  }
}

function advance(session: QuizSession): QuizSession {
  if (session.phase !== "feedback") return session
  const results = [...session.results, session.pending]
  const nextIndex = session.index + 1
  if (nextIndex >= session.questions.length) {
    return { phase: "summary", questions: session.questions, results }
  }
  return { phase: "question", questions: session.questions, index: nextIndex, results }
}

function retryMissed(session: QuizSession): QuizSession {
  if (session.phase !== "summary") return session
  const questions = missedQuestions(session.results)
  if (questions.length === 0) return session
  return { phase: "question", questions, index: 0, results: [] }
}

function scopePool(items: readonly CatalogItem[], scope: QuizScope): readonly CatalogItem[] {
  return filterCatalog({
    items,
    kinds: scope.kinds,
    regions: scope.regions,
    track: scope.track,
  })
}

function tryBuild(args: {
  subject: CatalogItem
  angle: QuizAngle
  items: readonly CatalogItem[]
  scopeItems: readonly CatalogItem[]
  owners: ReadonlyMap<string, number>
  rng: Rng
}): QuizQuestion | undefined {
  const stimulusPractice = pickStimulusPractice(args.subject, args.angle, args.owners, args.rng)
  if (args.angle === "name-from-exercise" && stimulusPractice === undefined) return undefined
  const correctLabel = labelFor(args.subject, args.angle, args.owners, args.rng, new Set())
  if (correctLabel === undefined) return undefined
  const distractors = pickDistractors({
    subject: args.subject,
    angle: args.angle,
    items: args.items,
    scopeItems: args.scopeItems,
    owners: args.owners,
    rng: args.rng,
    blocked: new Set([correctLabel]),
  })
  if (distractors === undefined) return undefined
  const choices = fourChoices(
    shuffle(
      [{ id: args.subject.id, label: correctLabel }, ...distractors],
      args.rng,
    ),
  )
  if (choices === undefined) return undefined
  return {
    id: `${args.subject.id}:${args.angle}`,
    angle: args.angle,
    prompt: promptFor(args.angle, args.subject.kind),
    stimulus: stimulusFor(args.subject, args.angle, stimulusPractice),
    choices,
    correctChoiceId: args.subject.id,
    explanation: explain(args.subject, stimulusPractice, correctLabel),
    subjectId: args.subject.id,
    showsPlate: showsPlate(args.angle),
  }
}

function pickDistractors(args: {
  subject: CatalogItem
  angle: QuizAngle
  items: readonly CatalogItem[]
  scopeItems: readonly CatalogItem[]
  owners: ReadonlyMap<string, number>
  rng: Rng
  blocked: Set<string>
}): readonly QuizChoice[] | undefined {
  const pool = distractorPool(args.items, args.scopeItems, args.subject)
  const ranked = pool
    .map((item) => ({ item, tier: tierOf(item, args.subject), roll: args.rng() }))
    .sort((left, right) => left.tier - right.tier || left.roll - right.roll)
  const chosen: QuizChoice[] = []
  for (const entry of ranked) {
    if (chosen.length === 3) break
    const label = labelFor(entry.item, args.angle, args.owners, args.rng, args.blocked)
    if (label === undefined) continue
    args.blocked.add(label)
    chosen.push({ id: entry.item.id, label })
  }
  if (chosen.length !== 3) return undefined
  return chosen
}

function distractorPool(
  items: readonly CatalogItem[],
  scopeItems: readonly CatalogItem[],
  subject: CatalogItem,
): readonly CatalogItem[] {
  const inScope = scopeItems.filter((item) => item.id !== subject.id)
  if (inScope.length >= 3) return inScope
  const sameKind = items.filter((item) => item.id !== subject.id && item.kind === subject.kind)
  if (sameKind.length >= 3) return sameKind
  return items.filter((item) => item.id !== subject.id)
}

function tierOf(item: CatalogItem, subject: CatalogItem): number {
  if (item.kind === subject.kind && item.region === subject.region) return 0
  if (item.kind === subject.kind) return 1
  if (item.region === subject.region) return 2
  return 3
}

function labelFor(
  item: CatalogItem,
  angle: QuizAngle,
  owners: ReadonlyMap<string, number>,
  rng: Rng,
  blocked: ReadonlySet<string>,
): string | undefined {
  switch (angle) {
    case "name-from-role":
    case "name-from-location":
    case "name-from-exercise":
    case "name-from-plate":
      return blocked.has(item.nameJa) ? undefined : item.nameJa
    case "role-from-name":
      return blocked.has(item.roleCue) ? undefined : item.roleCue
    case "exercise-from-name":
      return pickExerciseLabel(item, owners, rng, blocked)
    default: {
      const exhaustive: never = angle
      return exhaustive
    }
  }
}

function pickExerciseLabel(
  item: CatalogItem,
  owners: ReadonlyMap<string, number>,
  rng: Rng,
  blocked: ReadonlySet<string>,
): string | undefined {
  const available = uniquePractices(item, owners).filter((practice) => !blocked.has(practice.name))
  if (available.length === 0) return undefined
  const index = Math.floor(rng() * available.length)
  return available[index]?.name
}

function pickStimulusPractice(
  item: CatalogItem,
  angle: QuizAngle,
  owners: ReadonlyMap<string, number>,
  rng: Rng,
): TaggedPractice | undefined {
  if (angle !== "name-from-exercise") return undefined
  const available = uniquePractices(item, owners)
  if (available.length === 0) return undefined
  const index = Math.floor(rng() * available.length)
  return available[index]
}

function uniquePractices(
  item: CatalogItem,
  owners: ReadonlyMap<string, number>,
): readonly TaggedPractice[] {
  return practicesOf(item).filter((practice) => owners.get(practice.name) === 1)
}

function practicesOf(item: CatalogItem): readonly TaggedPractice[] {
  return [
    ...item.strength.map((practice) => ({
      name: practice.name,
      how: practice.how,
      modality: "筋トレ" as const,
    })),
    ...item.pilates.map((practice) => ({
      name: practice.name,
      how: practice.how,
      modality: "ピラティス" as const,
    })),
  ]
}

function exerciseOwners(items: readonly CatalogItem[]): ReadonlyMap<string, number> {
  const counts = new Map<string, number>()
  for (const item of items) {
    for (const practice of practicesOf(item)) {
      counts.set(practice.name, (counts.get(practice.name) ?? 0) + 1)
    }
  }
  return counts
}

function promptFor(angle: QuizAngle, kind: AnatomyKind): string {
  switch (angle) {
    case "name-from-role":
      return "この働きに最も近いのはどれ？"
    case "role-from-name":
      return kind === "muscle" ? "この筋肉の主な働きはどれ？" : "この骨の主な役割はどれ？"
    case "name-from-location":
      return "この場所にあるのはどれ？"
    case "name-from-exercise":
      return kind === "muscle" ? "この種目で主に働く筋肉はどれ？" : "この種目で主な目印になる骨はどれ？"
    case "exercise-from-name":
      return kind === "muscle" ? "この筋肉を使う種目はどれ？" : "この骨を意識する種目はどれ？"
    case "name-from-plate":
      return "図で光っているのはどれ？"
    default: {
      const exhaustive: never = angle
      return exhaustive
    }
  }
}

function stimulusFor(
  item: CatalogItem,
  angle: QuizAngle,
  practice: TaggedPractice | undefined,
): string {
  switch (angle) {
    case "name-from-role":
      return item.role
    case "role-from-name":
    case "exercise-from-name":
      return `${item.nameJa}（${item.reading}）`
    case "name-from-location":
      return item.location
    case "name-from-exercise":
      return practice === undefined ? "" : `${practice.name}（${practice.modality}）`
    case "name-from-plate": {
      const pin = pinFor(item.id)
      return `${SIDE_LABEL[pin.side]}の${KIND_LABEL[item.kind]}`
    }
    default: {
      const exhaustive: never = angle
      return exhaustive
    }
  }
}

function explain(
  item: CatalogItem,
  stimulus: TaggedPractice | undefined,
  correctLabel: string,
): string {
  const lead = `${item.nameJa}（${item.reading}）は ${item.nameEn}。${item.role}`
  const practice = stimulus ?? practicesOf(item).find((entry) => entry.name === correctLabel)
  if (practice === undefined) return lead
  return `${lead} 「${practice.name}」では${practice.how}`
}

function showsPlate(angle: QuizAngle): boolean {
  return angle === "name-from-plate" || angle === "role-from-name" || angle === "exercise-from-name"
}

function fourChoices(
  choices: readonly QuizChoice[],
): readonly [QuizChoice, QuizChoice, QuizChoice, QuizChoice] | undefined {
  if (choices.length !== 4) return undefined
  const first = choices[0]
  const second = choices[1]
  const third = choices[2]
  const fourth = choices[3]
  if (first === undefined || second === undefined || third === undefined || fourth === undefined) {
    return undefined
  }
  return [first, second, third, fourth]
}

function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng() * (index + 1))
    const current = copy[index]
    const other = copy[swap]
    if (current === undefined || other === undefined) continue
    copy[index] = other
    copy[swap] = current
  }
  return copy
}

function mulberry32(seed: number): Rng {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), state | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
