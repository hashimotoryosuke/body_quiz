import { catalog, type AnatomyId, type CatalogItem } from "./catalog"
import { exercises, type Exercise, type ExerciseId } from "./exercises"

export type SearchHit =
  | { readonly type: "exercise"; readonly id: ExerciseId; readonly label: string }
  | { readonly type: "item"; readonly id: AnatomyId; readonly label: string }

export function searchAnatomy(query: string): readonly SearchHit[] {
  const folded = fold(query)
  if (folded.length === 0) return []
  const hits: SearchHit[] = []
  const seen = new Set<string>()
  function add(hit: SearchHit) {
    const key = `${hit.type}:${hit.id}`
    if (seen.has(key)) return
    seen.add(key)
    hits.push(hit)
  }
  for (const exercise of exercises) {
    if (fold(exercise.name).includes(folded)) add(exerciseHit(exercise))
  }
  for (const item of catalog) {
    if (namesOf(item).some((name) => fold(name).includes(folded))) add(itemHit(item))
  }
  for (const item of catalog) {
    const practices = [...item.strength, ...item.pilates]
    if (practices.some((practice) => fold(practice.name).includes(folded))) add(itemHit(item))
  }
  return hits
}

function exerciseHit(exercise: Exercise): SearchHit {
  return { type: "exercise", id: exercise.id, label: exercise.name }
}

function itemHit(item: CatalogItem): SearchHit {
  return { type: "item", id: item.id, label: item.nameJa }
}

function namesOf(item: CatalogItem): readonly string[] {
  return [item.nameJa, item.reading, item.nameEn]
}

function fold(value: string): string {
  return toHiragana(value.normalize("NFKC").toLowerCase()).replace(/[\s・･\-_'’.]/g, "")
}

function toHiragana(value: string): string {
  return value.replace(/[\u30a1-\u30f6]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60))
}
