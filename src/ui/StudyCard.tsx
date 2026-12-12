import { useState } from "react"
import type { CatalogItem } from "../domain/catalog"
import type { ItemStats, Mastery } from "../domain/progress"
import { KIND_LABEL, REGION_LABEL, type Practice } from "../domain/types"

type StudyCardProps = {
  item: CatalogItem
  stats: ItemStats
  detailsPinned: boolean
  position: string
  onMastery: (mastery: Mastery) => void
  onPrevious: () => void
  onNext: () => void
  previousDisabled: boolean
  nextDisabled: boolean
}

export function StudyCard(props: StudyCardProps) {
  const [revealed, setRevealed] = useState(false)
  const showDetails = props.detailsPinned || revealed
  const { item } = props
  return (
    <article className={`card ${item.kind}`}>
      <p className="eyebrow">
        {KIND_LABEL[item.kind]} · {REGION_LABEL[item.region]}
      </p>
      <p className="reading">{item.reading}</p>
      <h2 className="structure-name">{item.nameJa}</h2>
      <p className="latin">{item.nameEn}</p>
      {showDetails ? (
        <div className="details">
          <section>
            <h3>場所</h3>
            <p>{item.location}</p>
          </section>
          <section>
            <h3>働き</h3>
            <p>{item.role}</p>
          </section>
          <PracticeList title="筋トレ" practices={item.strength} />
          <PracticeList title="ピラティス" practices={item.pilates} />
        </div>
      ) : (
        <div className="recall">
          <p>場所、働き、種目を思い出してから開く。</p>
          <button type="button" className="primary" onClick={() => setRevealed(true)}>
            答えを見る
          </button>
        </div>
      )}
      <div className="mastery">
        <button
          type="button"
          className="stamp learned"
          aria-pressed={props.stats.mastery === "learned"}
          onClick={() => props.onMastery("learned")}
        >
          覚えた
        </button>
        <button
          type="button"
          className="stamp review"
          aria-pressed={props.stats.mastery === "review"}
          onClick={() => props.onMastery("review")}
        >
          復習したい
        </button>
      </div>
      <div className="pager">
        <button type="button" onClick={props.onPrevious} disabled={props.previousDisabled}>
          前へ
        </button>
        <span>{props.position}</span>
        <button type="button" onClick={props.onNext} disabled={props.nextDisabled}>
          次へ
        </button>
      </div>
    </article>
  )
}

function PracticeList(props: { title: string; practices: readonly Practice[] }) {
  return (
    <section>
      <h3>{props.title}</h3>
      <ul className="practices">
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
