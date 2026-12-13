import type { AnatomyId, CatalogItem } from "../domain/catalog"
import { AXIS_LABEL, exercisesUsing, type ExerciseId, type PracticeAxis } from "../domain/exercises"
import type { Mastery, ItemStats } from "../domain/progress"
import { KIND_LABEL, type Practice } from "../domain/types"

type DetailCardProps = {
  item: CatalogItem
  stats: ItemStats
  axis: PracticeAxis
  onMastery: (id: AnatomyId, mastery: Mastery) => void
  onFocus: () => void
  onExercise: (id: ExerciseId) => void
}

export function DetailCard(props: DetailCardProps) {
  const first = props.axis === "pilates" ? "pilates" : "strength"
  const second = first === "pilates" ? "strength" : "pilates"
  const linked = exercisesUsing(props.item.id)
  return (
    <article className="detail-card">
      <header className="detail-head">
        <p className="eyebrow">{KIND_LABEL[props.item.kind]}</p>
        <h3>{props.item.nameJa}</h3>
        <p className="reading">{props.item.reading}</p>
        <p className="english">{props.item.nameEn}</p>
        <div className="mastery">
          <button
            type="button"
            aria-pressed={props.stats.mastery === "learned"}
            onClick={() => props.onMastery(props.item.id, "learned")}
          >
            覚えた
          </button>
          <button
            type="button"
            aria-pressed={props.stats.mastery === "review"}
            onClick={() => props.onMastery(props.item.id, "review")}
          >
            復習したい
          </button>
          <button type="button" className="text-button" onClick={props.onFocus}>
            3Dでこの部位へ
          </button>
        </div>
      </header>
      <dl className="facts">
        <div>
          <dt>部位</dt>
          <dd>{props.item.location}</dd>
        </div>
        <div>
          <dt>働き</dt>
          <dd>{props.item.role}</dd>
        </div>
      </dl>
      <PracticeBlock title={`${AXIS_LABEL[first]}での活かし方`} practices={props.item[first]} />
      <PracticeBlock title={`${AXIS_LABEL[second]}での活かし方`} practices={props.item[second]} />
      {linked.length > 0 ? (
        <div className="linked">
          <h4>3Dで同時に見る種目</h4>
          <div className="filter-row">
            {linked.map((exercise) => (
              <button key={exercise.id} type="button" className="chip" onClick={() => props.onExercise(exercise.id)}>
                {exercise.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </article>
  )
}

function PracticeBlock(props: { title: string; practices: readonly Practice[] }) {
  return (
    <section className="practice-block">
      <h4>{props.title}</h4>
      <ul>
        {props.practices.map((practice) => (
          <li key={practice.name}>
            <strong>{practice.name}</strong>
            <span>{practice.how}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
