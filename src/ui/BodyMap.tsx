import type { BodyRegion } from "../domain/types"

type BodyMapProps = {
  regions: readonly BodyRegion[]
  onFocusRegion: (region: BodyRegion) => void
}

export function BodyMap(props: BodyMapProps) {
  const sole = props.regions.length === 1 ? props.regions[0] : undefined
  return (
    <div className="bodymap">
      <svg viewBox="0 0 200 460" role="img" aria-label="体の部位。上半身、体幹、下半身を選べます。">
        <circle className="skin" cx="100" cy="40" r="22" />
        <path className="skin" d="M91 60h18v16H91z" />
        <path className={regionClass("upper", sole)} d="M58 92c8-22 76-22 84 0l8 78c2 18-22 30-50 30s-52-12-50-30z" />
        <path className={regionClass("upper", sole)} d="M60 100C34 112 24 156 30 196l16 6c2-36 10-70 28-90z" />
        <path className={regionClass("upper", sole)} d="M140 100c26 12 36 56 30 96l-16 6c-2-36-10-70-28-90z" />
        <ellipse className="skin" cx="34" cy="210" rx="11" ry="8" />
        <ellipse className="skin" cx="166" cy="210" rx="11" ry="8" />
        <path className={regionClass("core", sole)} d="M64 196c22 16 50 16 72 0l-2 58c-8 22-60 22-68 0z" />
        <path className={regionClass("lower", sole)} d="M66 250c20 14 48 14 68 0l4 48H118l-6-28h-24l-6 28H62z" />
        <path className={regionClass("lower", sole)} d="M64 294h28l4 70-8 68H66l6-68z" />
        <path className={regionClass("lower", sole)} d="M108 294h28l-6 70 6 68h-22l-8-68z" />
        <ellipse className="skin" cx="74" cy="438" rx="16" ry="7" />
        <ellipse className="skin" cx="126" cy="438" rx="16" ry="7" />
      </svg>
      <div className="bodymap-hits">
        <RegionButton region="upper" pressed={sole === "upper"} onFocusRegion={props.onFocusRegion} />
        <RegionButton region="core" pressed={sole === "core"} onFocusRegion={props.onFocusRegion} />
        <RegionButton region="lower" pressed={sole === "lower"} onFocusRegion={props.onFocusRegion} />
      </div>
    </div>
  )
}

function regionClass(region: BodyRegion, sole: BodyRegion | undefined): string {
  const state = sole === undefined ? "" : sole === region ? " is-on" : " is-off"
  return `region ${region}${state}`
}

function RegionButton(props: {
  region: BodyRegion
  pressed: boolean
  onFocusRegion: (region: BodyRegion) => void
}) {
  const label = props.region === "upper" ? "上半身" : props.region === "core" ? "体幹" : "下半身"
  return (
    <button
      type="button"
      className={`hit hit-${props.region}`}
      aria-pressed={props.pressed}
      onClick={() => props.onFocusRegion(props.region)}
    >
      <span>{label}</span>
    </button>
  )
}
