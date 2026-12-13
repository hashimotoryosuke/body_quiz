import { useEffect } from "react"
import { itemById } from "../domain/catalog"
import { viewFor } from "../domain/manifest"
import { AnatomyStage } from "./AnatomyStage"
import { scopeLabel, toggleMember } from "../domain/filters"
import {
  QUIZ_COUNTS,
  missedQuestions,
  scoreOf,
  type QuizEvent,
  type QuizQuestion,
  type QuizSession,
  type QuizSetup,
  type QuizSource,
} from "../domain/quiz"
import type { AnatomyKind, BodyRegion } from "../domain/types"
import { ScopeFilters } from "./ScopeFilters"

type QuizViewProps = {
  active: boolean
  setup: QuizSetup
  session: QuizSession
  eligibleCount: number
  onSetup: (setup: QuizSetup) => void
  onStart: () => void
  onEvent: (event: QuizEvent) => void
  onStudy: () => void
  onReset: () => void
}

export function QuizView(props: QuizViewProps) {
  const { session, onEvent } = props
  useEffect(() => {
    if (!props.active) return
    function onKey(event: KeyboardEvent) {
      if (session.phase === "question") {
        const choiceNumber = Number(event.key)
        if (!Number.isInteger(choiceNumber) || choiceNumber < 1 || choiceNumber > 4) return
        const choice = session.questions[session.index]?.choices[choiceNumber - 1]
        if (choice === undefined) return
        event.preventDefault()
        onEvent({ type: "answer", choiceId: choice.id })
      } else if (session.phase === "feedback" && event.key === "Enter") {
        event.preventDefault()
        onEvent({ type: "next" })
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [props.active, session, onEvent])

  if (session.phase === "setup") return <QuizSetupView {...props} />
  if (session.phase === "summary") {
    return (
    <QuizSummary
      session={session}
      onEvent={props.onEvent}
      onStart={props.onStart}
      onStudy={props.onStudy}
      onReset={props.onReset}
    />
  )
  }
  const question = session.questions[session.index]
  if (question === undefined) return <QuizSetupView {...props} />
  return (
    <QuizQuestionView
      question={question}
      index={session.index}
      total={session.questions.length}
      pending={session.phase === "feedback" ? session.pending : undefined}
      onEvent={props.onEvent}
      onReset={props.onReset}
    />
  )
}

function QuizSetupView(props: QuizViewProps) {
  const { setup } = props
  const reviewEmpty = setup.source === "review" && props.eligibleCount === 0
  return (
    <section className="quiz-setup">
      <h2>クイズの範囲</h2>
      <p className="lead">{scopeLabel(setup)}から出題します。</p>
      <ScopeFilters
        kinds={setup.kinds}
        regions={setup.regions}
        track={setup.track}
        onToggleKind={(kind: AnatomyKind) =>
          props.onSetup({ ...setup, kinds: toggleMember(setup.kinds, kind) })
        }
        onToggleRegion={(region: BodyRegion) =>
          props.onSetup({ ...setup, regions: toggleMember(setup.regions, region) })
        }
        onTrack={(track) => props.onSetup({ ...setup, track })}
      />
      <div className="filter-row" role="group" aria-label="出題モード">
        <button
          type="button"
          className="chip"
          aria-pressed={setup.source === "all"}
          onClick={() => props.onSetup({ ...setup, source: "all" satisfies QuizSource })}
        >
          すべての項目
        </button>
        <button
          type="button"
          className="chip"
          aria-pressed={setup.source === "review"}
          onClick={() => props.onSetup({ ...setup, source: "review" satisfies QuizSource })}
        >
          復習モード
        </button>
      </div>
      <p className="help">
        復習には、「復習したい」を付けた項目と、間違いが正解以上に残っている項目が入ります。
      </p>
      <div className="filter-row" role="group" aria-label="問題数">
        {QUIZ_COUNTS.map((count) => (
          <button
            key={count}
            type="button"
            className="chip"
            aria-pressed={setup.count === count}
            onClick={() => props.onSetup({ ...setup, count })}
          >
            {count}問
          </button>
        ))}
      </div>
      <p className="scope-line">対象 {props.eligibleCount} 項目</p>
      {reviewEmpty ? <p className="help">復習対象がまだありません。学習で印を付けるか、一度クイズで間違えるとここに入ります。</p> : null}
      <button type="button" className="primary" onClick={props.onStart} disabled={props.eligibleCount === 0}>
        クイズをはじめる
      </button>
    </section>
  )
}

function QuizQuestionView(props: {
  question: QuizQuestion
  index: number
  total: number
  pending: { choiceId: string; correct: boolean } | undefined
  onEvent: (event: QuizEvent) => void
  onReset: () => void
}) {
  const { question, pending } = props
  const answered = pending !== undefined
  return (
    <section className="quiz-card" aria-live="polite">
      <p className="eyebrow">
        {props.index + 1} / {props.total}
      </p>
      <h2 className="prompt">{question.prompt}</h2>
      {question.showsPlate ? (
        <div className="quiz-stage">
          <AnatomyStage
            highlight={{ mode: "item", id: question.subjectId }}
            layer="both"
            superficialOpacity={1}
            frame={{
              token: props.index + 1,
              direction: viewFor(question.subjectId),
              focusIds: [question.subjectId],
            }}
            caption="図で光っている部位"
            onPick={() => undefined}
          />
        </div>
      ) : null}
      <p className="stimulus">{question.stimulus}</p>
      <div className="choices">
        {question.choices.map((choice, index) => {
          const isCorrect = answered && choice.id === question.correctChoiceId
          const isWrong = answered && !pending.correct && choice.id === pending.choiceId
          return (
            <button
              key={choice.id}
              type="button"
              className={isCorrect ? "choice is-correct" : isWrong ? "choice is-wrong" : "choice"}
              disabled={answered}
              onClick={() => props.onEvent({ type: "answer", choiceId: choice.id })}
            >
              <span className="key">{index + 1}</span>
              <span>{choice.label}</span>
              {isCorrect ? <em>正解</em> : null}
              {isWrong ? <em>選択</em> : null}
            </button>
          )
        })}
      </div>
      {pending === undefined ? (
        <button type="button" className="text-button" onClick={props.onReset}>
          中断する
        </button>
      ) : (
        <div className={pending.correct ? "explain good" : "explain bad"}>
          <p className="verdict">{pending.correct ? "正解" : "不正解"}</p>
          <p>{question.explanation}</p>
          <button type="button" className="primary" onClick={() => props.onEvent({ type: "next" })}>
            {props.index + 1 === props.total ? "結果を見る" : "次の問題"}
          </button>
        </div>
      )}
    </section>
  )
}

function missLine(
  question: QuizQuestion,
  label: string | undefined,
  nameJa: string | undefined,
  reading: string | undefined,
): string {
  if (label === undefined || nameJa === undefined || reading === undefined) return question.prompt
  if (label === nameJa) return `答えは ${nameJa}（${reading}）`
  return `答えは ${label}。${nameJa}`
}

function QuizSummary(props: {
  session: Extract<QuizSession, { phase: "summary" }>
  onEvent: (event: QuizEvent) => void
  onStart: () => void
  onStudy: () => void
  onReset: () => void
}) {
  const score = scoreOf(props.session.results)
  const missed = missedQuestions(props.session.results)
  return (
    <section className="quiz-card summary">
      <p className="eyebrow">結果</p>
      <h2 className="score">
        {score.correct}
        <span> / {score.total}</span>
      </h2>
      <p className="lead">
        {score.total}問中{score.correct}問正解
      </p>
      {missed.length === 0 ? (
        <p className="help">全問正解です。学習の一覧で「覚えた」を付けておけます。</p>
      ) : (
        <ul className="missed">
          {missed.map((question) => {
            const correct = question.choices.find((choice) => choice.id === question.correctChoiceId)
            const subject = itemById(question.subjectId)
            return (
              <li key={question.id}>
                <p>{question.stimulus}</p>
                <p>{missLine(question, correct?.label, subject?.nameJa, subject?.reading)}</p>
              </li>
            )
          })}
        </ul>
      )}
      <div className="summary-actions">
        {missed.length > 0 ? (
          <button type="button" className="primary" onClick={() => props.onEvent({ type: "retry-missed" })}>
            間違えた問題をもう一度
          </button>
        ) : null}
        <button type="button" onClick={props.onStart}>
          同じ範囲でもう一度
        </button>
        <button type="button" onClick={props.onReset}>
          出題範囲を変える
        </button>
        <button type="button" onClick={props.onStudy}>
          学習に戻る
        </button>
      </div>
    </section>
  )
}
