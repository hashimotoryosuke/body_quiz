import { useEffect, useState } from "react"
import { catalog, type AnatomyId } from "../domain/catalog"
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
import { browserStore, loadProgress, loadSettings, saveProgress, saveSettings } from "../storage"
import { LearnView } from "./LearnView"
import { QuizView } from "./QuizView"

type Screen = "learn" | "quiz"

export function App() {
  const [store] = useState(browserStore)
  const [screen, setScreen] = useState<Screen>("learn")
  const [progress, setProgress] = useState(() => loadProgress(store))
  const [detailsPinned, setDetailsPinned] = useState(() => loadSettings(store).detailsPinned)
  const [setup, setSetup] = useState<QuizSetup>(defaultQuizSetup)
  const [session, setSession] = useState<QuizSession>({ phase: "setup" })

  useEffect(() => {
    saveProgress(store, progress)
  }, [store, progress])

  useEffect(() => {
    saveSettings(store, { detailsPinned })
  }, [store, detailsPinned])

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
            <p className="subtitle">筋トレとピラティスの筋肉と骨</p>
          </div>
        </div>
        <nav className="tabs" aria-label="モード">
          <button type="button" aria-pressed={screen === "learn"} onClick={() => setScreen("learn")}>
            学習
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
            detailsPinned={detailsPinned}
            onToggleDetails={setDetailsPinned}
            onMastery={onMastery}
            onQuizThis={(next) => {
              setSetup(next)
              setSession({ phase: "setup" })
              setScreen("quiz")
            }}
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
          筋肉の図は OpenStax『Anatomy and Physiology』図11.5（
          <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
          ）。引き出し線と英語ラベルは削除しています。
        </p>
        <p>
          骨の図は Mariana Ruiz Villarreal（LadyofHats）の骨格図（パブリックドメイン）。英語ラベルは削除しています。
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
