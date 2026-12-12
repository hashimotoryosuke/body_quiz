import { useEffect, useState } from "react"
import type { AnatomyId, CatalogItem } from "../domain/catalog"
import { filterCatalog, scopeLabel, toggleMember, type StudyTrack } from "../domain/filters"
import { learnedCount, statsFor, type Mastery, type ProgressState } from "../domain/progress"
import { pins } from "../domain/pins"
import { KINDS, REGIONS, type AnatomyKind, type BodyRegion, type BodySide } from "../domain/types"
import type { QuizSetup } from "../domain/quiz"
import { AnatomyFigure, markerFor } from "./AnatomyFigure"
import { ScopeFilters } from "./ScopeFilters"
import { StudyCard } from "./StudyCard"

type LearnViewProps = {
  active: boolean
  items: readonly CatalogItem[]
  progress: ProgressState
  detailsPinned: boolean
  onToggleDetails: (pinned: boolean) => void
  onMastery: (id: AnatomyId, mastery: Mastery) => void
  onQuizThis: (setup: QuizSetup) => void
}

export function LearnView(props: LearnViewProps) {
  const [kinds, setKinds] = useState<readonly AnatomyKind[]>(KINDS)
  const [regions, setRegions] = useState<readonly BodyRegion[]>(REGIONS)
  const [track, setTrack] = useState<StudyTrack | null>(null)
  const [currentId, setCurrentId] = useState<AnatomyId | undefined>(undefined)
  const [layer, setLayer] = useState<AnatomyKind>("muscle")
  const [side, setSide] = useState<BodySide>("front")
  const deck = filterCatalog({ items: props.items, kinds, regions, track })
  const current = deck.find((item) => item.id === currentId) ?? deck[0]
  const index = current === undefined ? -1 : deck.findIndex((item) => item.id === current.id)
  const learned = learnedCount(
    props.progress,
    deck.map((item) => item.id),
  )

  const selectedId = current?.id
  useEffect(() => {
    if (current === undefined || current.id !== selectedId) return
    setLayer(current.kind)
    setSide(pins[current.id].side)
    // Plate toggles call setLayer/setSide directly. This effect must not
    // depend on `current`: that object is read only when the opened card changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])

  useEffect(() => {
    if (!props.active) return
    function onKey(event: KeyboardEvent) {
      if (isTypingTarget(event.target)) return
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return
      event.preventDefault()
      const step = event.key === "ArrowRight" ? 1 : -1
      const next = deck[index + step]
      if (next !== undefined) setCurrentId(next.id)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [props.active, deck, index])

  return (
    <div className="learn">
      <aside className="sidebar">
        <AnatomyFigure
          layer={layer}
          side={side}
          markers={deck
            .filter((item) => item.kind === layer && pins[item.id].side === side)
            .map((item) => markerFor(item.id, item.nameJa, item.id === current?.id))}
          onSelect={setCurrentId}
          onLayer={setLayer}
          onSide={setSide}
        />
        {current !== undefined && (current.kind !== layer || pins[current.id].side !== side) ? (
          <button
            type="button"
            className="text-button"
            onClick={() => {
              setLayer(current.kind)
              setSide(pins[current.id].side)
            }}
          >
            {current.nameJa}の図へ戻る
          </button>
        ) : null}
        <ScopeFilters
          kinds={kinds}
          regions={regions}
          track={track}
          onToggleKind={(kind) => setKinds(toggleMember(kinds, kind))}
          onToggleRegion={(region) => setRegions(toggleMember(regions, region))}
          onTrack={setTrack}
        />
        <p className="scope-line">{scopeLabel({ kinds, regions, track })}</p>
        <p className="progress-line">
          覚えた {learned} / {deck.length}
        </p>
        <div className="meter" aria-hidden="true">
          <span style={{ width: deck.length === 0 ? "0%" : `${(learned / deck.length) * 100}%` }} />
        </div>
        <button
          type="button"
          className="primary block"
          onClick={() =>
            props.onQuizThis({
              kinds,
              regions,
              track,
              source: "all",
              count: 10,
            })
          }
        >
          この範囲でクイズ
        </button>
        <label className="option-row">
          <input
            type="checkbox"
            checked={props.detailsPinned}
            onChange={(event) => props.onToggleDetails(event.target.checked)}
          />
          詳細をいつも表示
        </label>
        <nav className="deck" aria-label="項目一覧">
          {deck.map((item) => {
            const mastery = statsFor(props.progress, item.id).mastery
            return (
              <button
                key={item.id}
                type="button"
                className={item.id === current?.id ? "deck-button is-current" : "deck-button"}
                onClick={() => setCurrentId(item.id)}
              >
                <i className={mastery === "unset" ? "dot" : `dot ${mastery}`} aria-hidden="true" />
                <span>{item.nameJa}</span>
              </button>
            )
          })}
        </nav>
      </aside>
      <div className="stage">
        {current === undefined ? (
          <p className="empty">この範囲の項目はありません。</p>
        ) : (
          <StudyCard
            key={current.id}
            item={current}
            stats={statsFor(props.progress, current.id)}
            detailsPinned={props.detailsPinned}
            position={`${index + 1} / ${deck.length}`}
            onMastery={(mastery) => props.onMastery(current.id, mastery)}
            onPrevious={() => {
              const previous = deck[index - 1]
              if (previous !== undefined) setCurrentId(previous.id)
            }}
            onNext={() => {
              const next = deck[index + 1]
              if (next !== undefined) setCurrentId(next.id)
            }}
            previousDisabled={index <= 0}
            nextDisabled={index < 0 || index >= deck.length - 1}
          />
        )}
      </div>
    </div>
  )
}

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
}
