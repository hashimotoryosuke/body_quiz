import { LAYERS, type LayerMode } from "../domain/highlight"
import type { FrameDirection } from "./AnatomyStage"

const LAYER_LABEL = {
  muscle: "筋肉",
  bone: "骨",
  both: "両方",
} as const satisfies Record<LayerMode, string>

const PRESETS = [
  ["front", "前面"],
  ["back", "背面"],
  ["left", "左"],
  ["right", "右"],
  ["reset", "リセット"],
] as const satisfies readonly (readonly [FrameDirection, string])[]

type StageToolsProps = {
  layer: LayerMode
  transparency: number
  onLayer: (layer: LayerMode) => void
  onTransparency: (value: number) => void
  onPreset: (direction: FrameDirection) => void
}

export function StageTools(props: StageToolsProps) {
  return (
    <div className="stage-tools">
      <div className="filter-row" role="group" aria-label="表示する層">
        {LAYERS.map((layer) => (
          <button
            key={layer}
            type="button"
            className="chip"
            aria-pressed={props.layer === layer}
            onClick={() => props.onLayer(layer)}
          >
            {LAYER_LABEL[layer]}
          </button>
        ))}
      </div>
      <label className="slider">
        <span>表層の透過</span>
        <input
          type="range"
          min={0}
          max={100}
          value={props.transparency}
          aria-valuetext={props.transparency === 0 ? "なし" : `${props.transparency}%`}
          onChange={(event) => props.onTransparency(Number(event.target.value))}
        />
      </label>
      <div className="filter-row" role="group" aria-label="カメラ">
        {PRESETS.map(([direction, label]) => (
          <button key={direction} type="button" className="chip" onClick={() => props.onPreset(direction)}>
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function RoleLegend() {
  return (
    <ul className="legend" aria-label="色の意味">
      <li>
        <i className="swatch prime" />
        主働筋
      </li>
      <li>
        <i className="swatch stabilizer" />
        安定・インナー
      </li>
      <li>
        <i className="swatch bone-role" />
        関与する骨
      </li>
    </ul>
  )
}

export function SelectLegend() {
  return (
    <ul className="legend" aria-label="色の意味">
      <li>
        <i className="swatch selected" />
        選択中
      </li>
      <li>
        <i className="swatch muted" />
        その他
      </li>
    </ul>
  )
}

export function superficialOpacity(transparency: number): number {
  return 1 - (transparency / 100) * 0.88
}
