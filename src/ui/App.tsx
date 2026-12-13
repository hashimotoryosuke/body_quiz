import { useEffect, useRef, useState } from "react"
import { catalog, type AnatomyId } from "../domain/catalog"
import type { ExerciseId, PracticeAxis } from "../domain/exercises"
import { exerciseById } from "../domain/exercises"
import {
  isReviewItem,
  markMastery,
  recordAnswer,
  statsFor,
  type Mastery,
} from "../domain/progress"
import {
  buildQuiz,
  defaultQuizSetup,
  eligibleItems,
  quizReducer,
  type QuizEvent,
  type QuizSession,
  type QuizSetup,
} from "../domain/quiz"
import { browserStore, loadProgress, saveProgress } from "../storage"
import { AtlasView } from "./AtlasView"
import { LearnView } from "./LearnView"
import { QuizView } from "./QuizView"

type Screen = "learn" | "atlas" | "quiz"

export function App() {
  const [store] = useState(browserStore)
  const [screen, setScreen] = useState<Screen>("learn")
  const [axis, setAxis] = useState<PracticeAxis>("strength")
  const [learnRequest, setLearnRequest] = useState<{ id: ExerciseId; token: number } | null>(null)
  const requestToken = useRef(0)
  const [progress, setProgress] = useState(() => loadProgress(store))
  const [setup, setSetup] = useState<QuizSetup>(defaultQuizSetup)
  const [session, setSession] = useState<QuizSession>({ phase: "setup" })

  useEffect(() => {
    saveProgress(store, progress)
  }, [store, progress])

  const eligibleCount = eligibleItems({
    items: catalog,
    scope: { ...setup, seed: 1 },
    isReview: (id) => isReviewItem(statsFor(progress, id)),
  }).length

  function startQuiz(nextSetup: QuizSetup) {
    const questions = buildQuiz({
      items: catalog,
      scope: { ...nextSetup, seed: freshSeed() },
      isReview: (id) => isReviewItem(statsFor(progress, id)),
    })
    setSetup(nextSetup)
    setSession(quizReducer({ phase: "setup" }, { type: "start", questions }))
    setScreen("quiz")
  }

  function onQuizEvent(event: QuizEvent) {
    if (event.type === "answer" && session.phase === "question") {
      const question = session.questions[session.index]
      const choice = question?.choices.find((item) => item.id === event.choiceId)
      if (question !== undefined && choice !== undefined) {
        setProgress((current) =>
          recordAnswer(current, question.subjectId, choice.id === question.correctChoiceId),
        )
      }
    }
    setSession((current) => quizReducer(current, event))
  }

  function onMastery(id: AnatomyId, mastery: Mastery) {
    setProgress((current) => markMastery(current, id, mastery))
  }

  function onExercise(id: ExerciseId) {
    requestToken.current += 1
    setAxis(exerciseById(id).axis)
    setLearnRequest({ id, token: requestToken.current })
    setScreen("learn")
  }

  return (
    <>
      <a className="skip" href="#main">
        内容へ
      </a>
      <header className="top">
        <div className="brand">
          <p className="mark">筋骨</p>
          <div>
            <p className="title">筋骨ノート</p>
            <p className="subtitle">筋トレとピラティスの3D解剖</p>
          </div>
        </div>
        <nav className="tabs" aria-label="画面">
          <button type="button" aria-pressed={screen === "learn"} onClick={() => setScreen("learn")}>
            学習
          </button>
          <button type="button" aria-pressed={screen === "atlas"} onClick={() => setScreen("atlas")}>
            3D図鑑
          </button>
          <button type="button" aria-pressed={screen === "quiz"} onClick={() => setScreen("quiz")}>
            クイズ
          </button>
        </nav>
      </header>
      <main id="main">
        <div hidden={screen !== "learn"}>
          <LearnView
            active={screen === "learn"}
            items={catalog}
            progress={progress}
            request={learnRequest}
            onMastery={onMastery}
          />
        </div>
        <div hidden={screen !== "atlas"}>
          <AtlasView
            active={screen === "atlas"}
            items={catalog}
            progress={progress}
            axis={axis}
            onMastery={onMastery}
            onExercise={onExercise}
          />
        </div>
        <div hidden={screen !== "quiz"}>
          <QuizView
            active={screen === "quiz"}
            setup={setup}
            session={session}
            eligibleCount={eligibleCount}
            onSetup={setSetup}
            onStart={() => startQuiz(setup)}
            onEvent={onQuizEvent}
            onStudy={() => setScreen("learn")}
            onReset={() => setSession({ phase: "setup" })}
          />
        </div>
      </main>
      <footer className="credits">
        <p>学習用の要約です。医療の診断や治療の代わりにはなりません。</p>
        <p>
          3Dモデルは Z-Anatomy（
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>
          ）のウェブ向け簡略版です。Z-Anatomy は BodyParts3D（© The Database Center for Life Science、
          <a href="https://creativecommons.org/licenses/by-sa/2.1/jp/">CC BY-SA 2.1 JP</a>
          ）に基づきます。筋膜・滑液包・腱を除き、学習項目ごとに結合して Meshopt 圧縮しています。派生物は CC BY-SA 4.0 です。
        </p>
      </footer>
    </>
  )
}

function freshSeed(): number {
  const buffer = new Uint32Array(1)
  crypto.getRandomValues(buffer)
  return buffer[0] ?? 1
}
