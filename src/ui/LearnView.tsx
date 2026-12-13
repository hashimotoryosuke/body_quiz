import { useEffect, useRef, useState } from "react"
import { itemById, type AnatomyId, type CatalogItem } from "../domain/catalog"
import {
  AXIS_LABEL,
  AXES,
  exerciseById,
  exercisesOn,
  involvedIds,
  type Exercise,
  type ExerciseId,
  type PracticeAxis,
} from "../domain/exercises"
import { filterCatalog, TRACK_LABEL, STUDY_TRACKS, toggleMember, type StudyTrack } from "../domain/filters"
import type { Highlight, LayerMode } from "../domain/highlight"
import { viewFor } from "../domain/manifest"
import { learnedCount, statsFor, type Mastery, type ProgressState } from "../domain/progress"
import { searchAnatomy, type SearchHit } from "../domain/search"
import { KIND_LABEL, KINDS, REGION_LABEL, REGIONS, type AnatomyKind, type BodyRegion } from "../domain/types"
import { AnatomyStage, type FrameDirection, type FrameRequest } from "./AnatomyStage"
import { DetailCard } from "./DetailCard"
import { RoleLegend, SelectLegend, StageTools, superficialOpacity } from "./StageChrome"

type Browse = "exercise" | "region" | "topic"

type LearnViewProps = {
  active: boolean
  items: readonly CatalogItem[]
  progress: ProgressState
  request: { id: ExerciseId; token: number } | null
  onMastery: (id: AnatomyId, mastery: Mastery) => void
}

export function LearnView(props: LearnViewProps) {
  const [axis, setAxis] = useState<PracticeAxis>("strength")
  const [browse, setBrowse] = useState<Browse>("exercise")
  const [query, setQuery] = useState("")
  const [exerciseId, setExerciseId] = useState<ExerciseId>("squat")
  const [itemId, setItemId] = useState<AnatomyId>("pectoralis-major")
  const [mode, setMode] = useState<"exercise" | "item">("exercise")
  const [kinds, setKinds] = useState<readonly AnatomyKind[]>(KINDS)
  const [regions, setRegions] = useState<readonly BodyRegion[]>(REGIONS)
  const [track, setTrack] = useState<StudyTrack>("inner")
  const [layer, setLayer] = useState<LayerMode>("both")
  const [transparency, setTransparency] = useState(0)
  const token = useRef(1)
  const [frame, setFrame] = useState<FrameRequest>(() => frameForExercise(exerciseById("squat"), 1, null))
  const exercise = exerciseById(exerciseId)
  const deck = filterCatalog({
    items: props.items,
    kinds,
    regions,
    track: browse === "topic" ? track : null,
  })
  const hits = searchAnatomy(query)
  const searching = query.trim().length > 0
  const highlight: Highlight =
    mode === "exercise"
      ? {
          mode: "roles",
          prime: exercise.prime,
          stabilizers: exercise.stabilizers,
          bones: exercise.bones,
        }
      : { mode: "item", id: itemId }
  const counted =
    mode === "exercise" && !searching && browse === "exercise"
      ? involvedIds(exercise)
      : deck.map((item) => item.id)
  const learned = learnedCount(props.progress, counted)

  function bump(next: Omit<FrameRequest, "token">) {
    token.current += 1
    setFrame({ ...next, token: token.current })
  }

  function openExercise(id: ExerciseId, focus: AnatomyId | null) {
    const next = exerciseById(id)
    setExerciseId(id)
    setMode("exercise")
    setBrowse("exercise")
    setAxis(next.axis)
    bump(focus === null
      ? { direction: next.view, focusIds: involvedIds(next) }
      : { direction: viewFor(focus), focusIds: [focus] })
  }

  function openItem(id: AnatomyId) {
    setItemId(id)
    setMode("item")
    bump({ direction: viewFor(id), focusIds: [id] })
  }

  const seenRequest = useRef(0)
  useEffect(() => {
    const request = props.request
    if (request === null || request.token === seenRequest.current) return
    seenRequest.current = request.token
    openExercise(request.id, null)
  }, [props.request])

  function preset(direction: FrameDirection) {
    if (direction === "reset") {
      bump({ direction, focusIds: [] })
      return
    }
    const focusIds = mode === "exercise" ? involvedIds(exercise) : [itemId]
    bump({ direction, focusIds })
  }

  useEffect(() => {
    if (!props.active) return
    function onKey(event: KeyboardEvent) {
      if (isTypingTarget(event.target)) return
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return
      event.preventDefault()
      const step = event.key === "ArrowRight" ? 1 : -1
      if (mode === "exercise" && browse === "exercise" && !searching) {
        const list = exercisesOn(axis)
        const index = list.findIndex((item) => item.id === exerciseId)
        const next = list[index + step]
        if (next !== undefined) openExercise(next.id, null)
        return
      }
      const index = deck.findIndex((item) => item.id === itemId)
      const next = deck[index + step]
      if (next !== undefined) openItem(next.id)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const caption = mode === "exercise" ? `${exercise.name}で働く筋肉と骨` : `${itemById(itemId)?.nameJa ?? "部位"}の位置`

  return (
    <section className="learn">
      <div className="learn-head">
        <div>
          <h2>学習</h2>
          <p className="lead">種目の説明を先に読んで、隣の3Dで位置を確認します。</p>
        </div>
        <label className="search">
          <span>検索</span>
          <input
            value={query}
            placeholder="日本語名・読み・英語名・種目名"
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="filter-row" role="group" aria-label="練習の軸">
          {AXES.map((value) => (
            <button
              key={value}
              type="button"
              className="chip"
              aria-pressed={axis === value}
              onClick={() => {
                setAxis(value)
                const first = exercisesOn(value)[0]
                if (first !== undefined) openExercise(first.id, null)
              }}
            >
              {AXIS_LABEL[value]}
            </button>
          ))}
        </div>
        <div className="filter-row" role="group" aria-label="学び方">
          {(
            [
              ["exercise", "種目"],
              ["region", "部位"],
              ["topic", "テーマ"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="chip"
              aria-pressed={browse === value && !searching}
              onClick={() => {
                setQuery("")
                setBrowse(value)
                if (value === "exercise") openExercise(exerciseId, null)
                else {
                  const nextDeck = filterCatalog({
                    items: props.items,
                    kinds,
                    regions,
                    track: value === "topic" ? track : null,
                  })
                  const first = nextDeck[0]
                  if (first !== undefined) openItem(first.id)
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="progress-line">
          覚えた {learned} / {counted.length}
        </p>
      </div>
      <div className="learn-layout">
        <div className="learn-copy">
          {searching ? (
            <HitList
              hits={hits}
              onExercise={(id) => openExercise(id, null)}
              onItem={openItem}
            />
          ) : browse === "exercise" ? (
            <ExerciseBoard
              axis={axis}
              exercise={exercise}
              progress={props.progress}
              onOpen={openExercise}
              onMastery={props.onMastery}
            />
          ) : (
            <RegionBoard
              browse={browse}
              kinds={kinds}
              regions={regions}
              track={track}
              deck={deck}
              currentId={itemId}
              axis={axis}
              progress={props.progress}
              onKinds={setKinds}
              onRegions={setRegions}
              onTrack={setTrack}
              onItem={openItem}
              onMastery={props.onMastery}
              onExercise={(id) => openExercise(id, null)}
            />
          )}
        </div>
        <aside className="stage-column">
          {mode === "exercise" ? <RoleLegend /> : <SelectLegend />}
          <StageTools
            layer={layer}
            transparency={transparency}
            onLayer={setLayer}
            onTransparency={setTransparency}
            onPreset={preset}
          />
          {props.active ? (
            <AnatomyStage
              highlight={highlight}
              layer={layer}
              superficialOpacity={superficialOpacity(transparency)}
              frame={frame}
              caption={caption}
              onPick={openItem}
            />
          ) : null}
        </aside>
      </div>
    </section>
  )
}

function ExerciseBoard(props: {
  axis: PracticeAxis
  exercise: Exercise
  progress: ProgressState
  onOpen: (id: ExerciseId, focus: AnatomyId | null) => void
  onMastery: (id: AnatomyId, mastery: Mastery) => void
}) {
  return (
    <div>
      <div className="card-grid">
        {exercisesOn(props.axis).map((exercise) => (
          <button
            key={exercise.id}
            type="button"
            className={exercise.id === props.exercise.id ? "exercise-card is-current" : "exercise-card"}
            aria-pressed={exercise.id === props.exercise.id}
            onClick={() => props.onOpen(exercise.id, null)}
          >
            <strong>{exercise.name}</strong>
            <span>{exercise.summary}</span>
          </button>
        ))}
      </div>
      <article className="exercise-detail">
        <p className="eyebrow">{AXIS_LABEL[props.exercise.axis]}</p>
        <h3>{props.exercise.name}</h3>
        <p>{props.exercise.summary}</p>
        <RoleGroup
          title="主働筋"
          ids={props.exercise.prime}
          axis={props.axis}
          progress={props.progress}
          onFocus={(id) => props.onOpen(props.exercise.id, id)}
          onMastery={props.onMastery}
          onExercise={(id) => props.onOpen(id, null)}
        />
        <RoleGroup
          title="安定・インナー筋"
          ids={props.exercise.stabilizers}
          axis={props.axis}
          progress={props.progress}
          onFocus={(id) => props.onOpen(props.exercise.id, id)}
          onMastery={props.onMastery}
          onExercise={(id) => props.onOpen(id, null)}
        />
        <RoleGroup
          title="関与する骨"
          ids={props.exercise.bones}
          axis={props.axis}
          progress={props.progress}
          onFocus={(id) => props.onOpen(props.exercise.id, id)}
          onMastery={props.onMastery}
          onExercise={(id) => props.onOpen(id, null)}
        />
      </article>
    </div>
  )
}

function RoleGroup(props: {
  title: string
  ids: readonly AnatomyId[]
  axis: PracticeAxis
  progress: ProgressState
  onFocus: (id: AnatomyId) => void
  onMastery: (id: AnatomyId, mastery: Mastery) => void
  onExercise: (id: ExerciseId) => void
}) {
  return (
    <section className="role-group">
      <h4>{props.title}</h4>
      {props.ids.map((id) => {
        const item = itemById(id)
        if (item === undefined) return null
        return (
          <DetailCard
            key={id}
            item={item}
            stats={statsFor(props.progress, id)}
            axis={props.axis}
            onMastery={props.onMastery}
            onFocus={() => props.onFocus(id)}
            onExercise={props.onExercise}
          />
        )
      })}
    </section>
  )
}

function RegionBoard(props: {
  browse: Browse
  kinds: readonly AnatomyKind[]
  regions: readonly BodyRegion[]
  track: StudyTrack
  deck: readonly CatalogItem[]
  currentId: AnatomyId
  axis: PracticeAxis
  progress: ProgressState
  onKinds: (kinds: readonly AnatomyKind[]) => void
  onRegions: (regions: readonly BodyRegion[]) => void
  onTrack: (track: StudyTrack) => void
  onItem: (id: AnatomyId) => void
  onMastery: (id: AnatomyId, mastery: Mastery) => void
  onExercise: (id: ExerciseId) => void
}) {
  const current = props.deck.find((item) => item.id === props.currentId) ?? props.deck[0]
  return (
    <div>
      {props.browse === "region" ? (
        <>
          <div className="filter-row" role="group" aria-label="種類">
            {KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                className="chip"
                aria-pressed={props.kinds.includes(kind)}
                onClick={() => props.onKinds(toggleMember(props.kinds, kind))}
              >
                {KIND_LABEL[kind]}
              </button>
            ))}
          </div>
          <div className="filter-row" role="group" aria-label="部位">
            {REGIONS.map((region) => (
              <button
                key={region}
                type="button"
                className="chip"
                aria-pressed={props.regions.includes(region)}
                onClick={() => props.onRegions(toggleMember(props.regions, region))}
              >
                {REGION_LABEL[region]}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="filter-row" role="group" aria-label="テーマ">
          {STUDY_TRACKS.map((value) => (
            <button
              key={value}
              type="button"
              className="chip"
              aria-pressed={props.track === value}
              onClick={() => props.onTrack(value)}
            >
              {TRACK_LABEL[value]}
            </button>
          ))}
        </div>
      )}
      <div className="card-grid">
        {props.deck.map((item) => (
          <button
            key={item.id}
            type="button"
            className={item.id === current?.id ? "exercise-card is-current" : "exercise-card"}
            aria-pressed={item.id === current?.id}
            onClick={() => props.onItem(item.id)}
          >
            <strong>{item.nameJa}</strong>
            <span>{item.nameEn}</span>
          </button>
        ))}
      </div>
      {current === undefined ? (
        <p className="empty">この範囲の項目はありません。</p>
      ) : (
        <DetailCard
          item={current}
          stats={statsFor(props.progress, current.id)}
          axis={props.axis}
          onMastery={props.onMastery}
          onFocus={() => props.onItem(current.id)}
          onExercise={props.onExercise}
        />
      )}
    </div>
  )
}

function HitList(props: {
  hits: readonly SearchHit[]
  onExercise: (id: ExerciseId) => void
  onItem: (id: AnatomyId) => void
}) {
  if (props.hits.length === 0) return <p className="empty">一致する項目はありません。</p>
  return (
    <div className="card-grid">
      {props.hits.map((hit) => (
        <button
          key={`${hit.type}:${hit.id}`}
          type="button"
          className="exercise-card"
          onClick={() => (hit.type === "exercise" ? props.onExercise(hit.id) : props.onItem(hit.id))}
        >
          <strong>{hit.label}</strong>
          <span>{hit.type === "exercise" ? "種目" : "部位"}</span>
        </button>
      ))}
    </div>
  )
}

function frameForExercise(exercise: Exercise, token: number, focus: AnatomyId | null): FrameRequest {
  if (focus !== null) return { token, direction: viewFor(focus), focusIds: [focus] }
  return { token, direction: exercise.view, focusIds: involvedIds(exercise) }
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable
}
