import { describe, expect, it } from "vitest"
import { catalog, itemById, type AnatomyId } from "./catalog"
import { buildQuiz, eligibleItems, missedQuestions, quizReducer, scoreOf } from "./quiz"

const allScope = {
  kinds: ["muscle", "bone"] as const,
  regions: ["upper", "core", "lower"] as const,
  track: null,
  source: "all" as const,
  count: 10,
  seed: 7,
}

function labelOwnedByCorrectChoice(question: ReturnType<typeof buildQuiz>[number]): boolean {
  const correct = question.choices.find((choice) => choice.id === question.correctChoiceId)
  const subject = itemById(question.subjectId)
  if (correct === undefined || subject === undefined) return false
  switch (question.angle) {
    case "name-from-role":
    case "name-from-location":
    case "name-from-exercise":
      return correct.label === subject.nameJa && question.stimulus.length > 0 && !question.showsPlate
    case "name-from-plate":
      return (
        correct.label === subject.nameJa &&
        question.showsPlate &&
        !question.stimulus.includes(subject.nameJa)
      )
    case "role-from-name":
      return correct.label === subject.roleCue && question.stimulus.includes(subject.nameJa) && question.showsPlate
    case "exercise-from-name":
      return (
        [...subject.strength, ...subject.pilates].some((practice) => practice.name === correct.label) &&
        question.showsPlate
      )
    default: {
      const exhaustive: never = question.angle
      return exhaustive
    }
  }
}

describe("buildQuiz", () => {
  it("builds a stable four-choice quiz inside the selected scope", () => {
    const first = buildQuiz({ items: catalog, scope: allScope, isReview: () => false })
    const second = buildQuiz({ items: catalog, scope: allScope, isReview: () => false })
    expect(first.map((question) => question.id)).toEqual(second.map((question) => question.id))
    expect(first).toHaveLength(10)
    expect(new Set(first.slice(0, 5).map((question) => question.angle)).size).toBe(5)
    for (const question of first) {
      expect(question.choices).toHaveLength(4)
      expect(new Set(question.choices.map((choice) => choice.label)).size).toBe(4)
      expect(new Set(question.choices.map((choice) => choice.id)).size).toBe(4)
      expect(question.correctChoiceId).toBe(question.subjectId)
      expect(labelOwnedByCorrectChoice(question)).toBe(true)
      expect(question.explanation).toContain(itemById(question.subjectId)?.nameEn ?? "")
    }
  })

  it("asks only about the selected region and kind", () => {
    const questions = buildQuiz({
      items: catalog,
      scope: { ...allScope, kinds: ["bone"], regions: ["lower"], count: 8, seed: 3 },
      isReview: () => false,
    })
    expect(questions.length).toBeGreaterThan(0)
    for (const question of questions) {
      const subject = itemById(question.subjectId)
      expect(subject?.kind).toBe("bone")
      expect(subject?.region).toBe("lower")
    }
  })

  it("reviews one weak item without leaving the learner with an empty quiz", () => {
    const only = new Set<AnatomyId>(["pectoralis-major"])
    const questions = buildQuiz({
      items: catalog,
      scope: { ...allScope, source: "review", count: 5, seed: 11 },
      isReview: (id) => only.has(id),
    })
    expect(questions.length).toBeGreaterThan(0)
    expect(questions.every((question) => question.subjectId === "pectoralis-major")).toBe(true)
    expect(eligibleItems({
      items: catalog,
      scope: { ...allScope, source: "review", count: 5, seed: 11 },
      isReview: () => false,
    })).toHaveLength(0)
  })

  it("returns no questions when the pool is a single structure", () => {
    const questions = buildQuiz({
      items: catalog.slice(0, 1),
      scope: allScope,
      isReview: () => false,
    })
    expect(questions).toEqual([])
  })

  it("rejects a non-positive count", () => {
    expect(
      buildQuiz({ items: catalog, scope: { ...allScope, count: 0 }, isReview: () => false }),
    ).toEqual([])
  })

  it("asks the spine track about the vertebral column", () => {
    const questions = buildQuiz({
      items: catalog,
      scope: { ...allScope, track: "spine", kinds: ["bone"], count: 5, seed: 4 },
      isReview: () => false,
    })
    expect(questions.length).toBeGreaterThan(0)
    const allowed = new Set(["cervical-vertebrae", "thoracic-vertebrae", "lumbar-vertebrae", "sacrum", "coccyx"])
    for (const question of questions) {
      expect(allowed.has(question.subjectId)).toBe(true)
      expect(question.choices).toHaveLength(4)
    }
  })

  it("asks the inner track about the deep core", () => {
    const questions = buildQuiz({
      items: catalog,
      scope: { ...allScope, track: "inner", kinds: ["muscle"], count: 6, seed: 9 },
      isReview: () => false,
    })
    const subjects = new Set(questions.map((question) => question.subjectId))
    expect(subjects.has("pectoralis-major")).toBe(false)
    expect(subjects.size).toBeGreaterThan(0)
    for (const question of questions) {
      expect(question.choices).toHaveLength(4)
    }
  })
})

describe("quizReducer", () => {
  const questions = buildQuiz({ items: catalog, scope: { ...allScope, count: 2 }, isReview: () => false })

  it("records a wrong answer, then a right one, and retries only the miss", () => {
    const started = quizReducer({ phase: "setup" }, { type: "start", questions })
    expect(started.phase).toBe("question")
    if (started.phase !== "question") return
    const wrongChoice = started.questions[0]?.choices.find(
      (choice) => choice.id !== started.questions[0]?.correctChoiceId,
    )
    const answered = quizReducer(started, { type: "answer", choiceId: wrongChoice?.id ?? "" })
    expect(answered.phase).toBe("feedback")
    if (answered.phase !== "feedback") return
    expect(answered.pending.correct).toBe(false)
    const next = quizReducer(answered, { type: "next" })
    expect(next.phase).toBe("question")
    if (next.phase !== "question") return
    const correctId = next.questions[next.index]?.correctChoiceId ?? ""
    const second = quizReducer(next, { type: "answer", choiceId: correctId })
    const summary = quizReducer(second, { type: "next" })
    expect(summary.phase).toBe("summary")
    if (summary.phase !== "summary") return
    expect(scoreOf(summary.results)).toEqual({ correct: 1, total: 2 })
    const retried = quizReducer(summary, { type: "retry-missed" })
    expect(retried.phase).toBe("question")
    if (retried.phase !== "question") return
    expect(retried.questions.map((question) => question.id)).toEqual(
      missedQuestions(summary.results).map((question) => question.id),
    )
    expect(retried.questions).toHaveLength(1)
  })

  it("ignores answers that are not one of the choices", () => {
    const started = quizReducer({ phase: "setup" }, { type: "start", questions })
    const ignored = quizReducer(started, { type: "answer", choiceId: "not-a-choice" })
    expect(ignored.phase).toBe("question")
  })

  it("stays on the summary when every answer was correct", () => {
    let session = quizReducer({ phase: "setup" }, { type: "start", questions })
    while (session.phase === "question" || session.phase === "feedback") {
      if (session.phase === "question") {
        const id = session.questions[session.index]?.correctChoiceId
        if (id === undefined) break
        session = quizReducer(session, { type: "answer", choiceId: id })
      } else {
        session = quizReducer(session, { type: "next" })
      }
    }
    expect(session.phase).toBe("summary")
    if (session.phase !== "summary") return
    expect(quizReducer(session, { type: "retry-missed" })).toBe(session)
  })
})
