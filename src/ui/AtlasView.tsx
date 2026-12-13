import { useRef, useState } from "react"
import { itemById, type AnatomyId, type CatalogItem } from "../domain/catalog"
import type { ExerciseId, PracticeAxis } from "../domain/exercises"
import type { Highlight, LayerMode } from "../domain/highlight"
import { viewFor } from "../domain/manifest"
import { statsFor, type Mastery, type ProgressState } from "../domain/progress"
import { searchAnatomy } from "../domain/search"
import { KIND_LABEL } from "../domain/types"
import { AnatomyStage, type FrameDirection, type FrameRequest } from "./AnatomyStage"
import { DetailCard } from "./DetailCard"
import { SelectLegend, StageTools, superficialOpacity } from "./StageChrome"

type AtlasViewProps = {
  active: boolean
  items: readonly CatalogItem[]
  progress: ProgressState
  axis: PracticeAxis
  onMastery: (id: AnatomyId, mastery: Mastery) => void
  onExercise: (id: ExerciseId) => void
}

export function AtlasView(props: AtlasViewProps) {
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<AnatomyId | null>(null)
  const [layer, setLayer] = useState<LayerMode>("both")
  const [transparency, setTransparency] = useState(0)
  const token = useRef(1)
  const [frame, setFrame] = useState<FrameRequest>({ token: 1, direction: "reset", focusIds: [] })
  const hits = searchAnatomy(query)
  const visible = props.items.filter((item) => {
    if (query.trim().length > 0) return hits.some((hit) => hit.type === "item" && hit.id === item.id)
    if (layer === "both") return true
    return item.kind === layer
  })
  const selectedItem = selected === null ? undefined : itemById(selected)
  const highlight: Highlight = selected === null ? { mode: "idle" } : { mode: "item", id: selected }

  function select(id: AnatomyId | null) {
    setSelected(id)
    token.current += 1
    setFrame(
      id === null
        ? { token: token.current, direction: "reset", focusIds: [] }
        : { token: token.current, direction: viewFor(id), focusIds: [id] },
    )
  }

  function preset(direction: FrameDirection) {
    token.current += 1
    setFrame({
      token: token.current,
      direction,
      focusIds: direction === "reset" || selected === null ? [] : [selected],
    })
  }

  return (
    <section className="atlas">
      <div className="atlas-layout">
        <div className="atlas-stage">
          <div className="atlas-toolbar">
            <div>
              <h2>3D図鑑</h2>
              <p className="lead">ドラッグで回転、ホイールやピンチで拡大、右ドラッグで移動します。</p>
            </div>
            <SelectLegend />
            <StageTools
              layer={layer}
              transparency={transparency}
              onLayer={setLayer}
              onTransparency={setTransparency}
              onPreset={preset}
            />
          </div>
          {props.active ? (
            <AnatomyStage
              highlight={highlight}
              layer={layer}
              superficialOpacity={superficialOpacity(transparency)}
              frame={frame}
              caption={selectedItem === undefined ? "全身の3Dモデル" : `${selectedItem.nameJa}を表示`}
              onPick={select}
            />
          ) : null}
        </div>
        <aside className="atlas-side">
          <label className="search">
            <span>検索</span>
            <input
              value={query}
              placeholder="日本語名・読み・英語名・種目名"
              autoComplete="off"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <nav className="atlas-list" aria-label="部位一覧">
            {visible.map((item) => {
              const mastery = statsFor(props.progress, item.id).mastery
              return (
                <button
                  key={item.id}
                  type="button"
                  className={item.id === selected ? "deck-button is-current" : "deck-button"}
                  aria-pressed={item.id === selected}
                  onClick={() => select(item.id)}
                >
                  <i className={mastery === "unset" ? "dot" : `dot ${mastery}`} aria-hidden="true" />
                  <span>{item.nameJa}</span>
                  <small>{KIND_LABEL[item.kind]}</small>
                </button>
              )
            })}
          </nav>
          {selectedItem === undefined ? (
            <p className="help">モデル上の筋肉か骨をタップすると、その形だけが残ります。</p>
          ) : (
            <DetailCard
              item={selectedItem}
              stats={statsFor(props.progress, selectedItem.id)}
              axis={props.axis}
              onMastery={props.onMastery}
              onFocus={() => select(selectedItem.id)}
              onExercise={props.onExercise}
            />
          )}
        </aside>
      </div>
    </section>
  )
}
