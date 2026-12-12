import { STUDY_TRACKS, TRACK_LABEL, type StudyTrack } from "../domain/filters"
import { KIND_LABEL, KINDS, REGION_LABEL, REGIONS, type AnatomyKind, type BodyRegion } from "../domain/types"

type ScopeFiltersProps = {
  kinds: readonly AnatomyKind[]
  regions: readonly BodyRegion[]
  track: StudyTrack | null
  onToggleKind: (kind: AnatomyKind) => void
  onToggleRegion: (region: BodyRegion) => void
  onTrack: (track: StudyTrack | null) => void
}

export function ScopeFilters(props: ScopeFiltersProps) {
  return (
    <div className="filters">
      <div className="filter-row" role="group" aria-label="種類">
        {KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            className={`chip ${kind}`}
            aria-pressed={props.kinds.includes(kind)}
            onClick={() => props.onToggleKind(kind)}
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
            onClick={() => props.onToggleRegion(region)}
          >
            {REGION_LABEL[region]}
          </button>
        ))}
      </div>
      <div className="filter-row" role="group" aria-label="重点">
        <button
          type="button"
          className="chip"
          aria-pressed={props.track === null}
          onClick={() => props.onTrack(null)}
        >
          すべて
        </button>
        {STUDY_TRACKS.map((track) => (
          <button
            key={track}
            type="button"
            className="chip"
            aria-pressed={props.track === track}
            onClick={() => props.onTrack(props.track === track ? null : track)}
          >
            {TRACK_LABEL[track]}
          </button>
        ))}
      </div>
    </div>
  )
}
