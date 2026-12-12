import { pinFor } from "../domain/pins"
import { KIND_LABEL, SIDE_LABEL, type AnatomyKind, type BodySide } from "../domain/types"
import type { AnatomyId } from "../domain/catalog"

export type FigureMarker = {
  readonly id: AnatomyId
  readonly x: number
  readonly y: number
  readonly selected: boolean
  readonly label: string
}

type AnatomyFigureProps = {
  layer: AnatomyKind
  side: BodySide
  markers: readonly FigureMarker[]
  onSelect: ((id: AnatomyId) => void) | null
  onLayer: ((layer: AnatomyKind) => void) | null
  onSide: ((side: BodySide) => void) | null
}

const FILES = {
  muscle: { front: "muscles-front.png", back: "muscles-back.png" },
  bone: { front: "skeleton-front.png", back: "skeleton-back.png" },
} as const

export function AnatomyFigure(props: AnatomyFigureProps) {
  const file = FILES[props.layer][props.side]
  const src = `${import.meta.env.BASE_URL}anatomy/${file}`
  const caption = `${SIDE_LABEL[props.side]}の${KIND_LABEL[props.layer]}`
  return (
    <div className="plate-wrap">
      <div className="plate-toggles">
        <Toggle
          label="筋肉"
          pressed={props.layer === "muscle"}
          onClick={props.onLayer === null ? null : () => props.onLayer?.("muscle")}
        />
        <Toggle
          label="骨"
          pressed={props.layer === "bone"}
          onClick={props.onLayer === null ? null : () => props.onLayer?.("bone")}
        />
        <Toggle
          label="前面"
          pressed={props.side === "front"}
          onClick={props.onSide === null ? null : () => props.onSide?.("front")}
        />
        <Toggle
          label="背面"
          pressed={props.side === "back"}
          onClick={props.onSide === null ? null : () => props.onSide?.("back")}
        />
      </div>
      <div className="plate">
        <img src={src} alt={caption} />
        {props.markers.map((marker) => (
          <button
            key={marker.id}
            type="button"
            className={marker.selected ? `pin ${props.layer} is-on` : `pin ${props.layer}`}
            style={{ left: `${marker.x}%`, top: `${marker.y}%` }}
            aria-label={props.onSelect === null ? "印" : marker.label}
            disabled={props.onSelect === null}
            onClick={() => props.onSelect?.(marker.id)}
          >
            {props.onSelect !== null && marker.selected ? <span className="pin-label">{marker.label}</span> : null}
          </button>
        ))}
      </div>
    </div>
  )
}

export function markerFor(id: AnatomyId, label: string, selected: boolean): FigureMarker {
  const pin = pinFor(id)
  return { id, x: pin.x, y: pin.y, selected, label }
}

function Toggle(props: { label: string; pressed: boolean; onClick: (() => void) | null }) {
  return (
    <button
      type="button"
      className="chip"
      aria-pressed={props.pressed}
      disabled={props.onClick === null}
      onClick={props.onClick ?? undefined}
    >
      {props.label}
    </button>
  )
}
