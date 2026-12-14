import { articles, publications, sections } from './catalog'
import { exercises } from './practices'
import { aliases, links, stem, tokens } from './search'

// Both the reader and the assistant use this registry. No copy of article text or titles.
export const materials = [...articles, ...publications, ...exercises]
export type Item = (typeof materials)[number]
export type Kind = Item['contentType']
export const byId = new Map(materials.map((m) => [m.id, m]))
export const related: Record<string, string> = {
  visit: 'visit-plan',
  forget: 'memory-log',
  stress: 'relax',
  sleep: 'sleep-log',
  anxiety: 'feeling-log',
  mood: 'feeling-log',
  care: 'habits',
  motion: 'movement-plan',
  learning: 'leisure',
  change: 'checkup',
  caregiver: 'resources',
}
const stop = new Set(
  tokens(
    'и а в во на для про об о от по при к со с из или за у до ли же не но то это как какие какой какая что чем чего почему когда зачем если где еще больше мне я меня мы моя мой тоже стал стала часто очень можете можно стоит есть надо нужно хочу хотелось пожалуйста бы свой такая такой которых также этого этом расскажи расскажите найти найди найдите покажи покажите посоветуй подскажи подскажите дайте читать прочитать почитать интересует узнай узнать понять помоги подробнее информация материал материалы информацию статьи статья статью прочесть ищу поиск библиотека библиотеке библиотеку полезного такое делать начать подбери подберите связано влияет влияют тебе думаю сказать скажи рассказать просят самое своего себя желаю именно интересного',
  ),
)
export function normalize(value: string) {
  return tokens(value).join(' ')
}
export function searchTerms(value: string) {
  return [...new Set(tokens(value).filter((t) => t.length >= 2 && !stop.has(t)))].slice(0, 18)
}

// One insertion, deletion, substitution or transposition. Avoid fuzzy matching short words.
function near(a: string, b: string) {
  if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (i === a.length) return true
  if (a.length !== b.length)
    return a.length > b.length ? a.slice(i + 1) === b.slice(i) : b.slice(i + 1) === a.slice(i)
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i + 1] === b[i] && a[i] === b[i + 1] && a.slice(i + 2) === b.slice(i + 2))
  )
}
function fields(item: Item) {
  const text =
    item.contentType === 'article'
      ? [item.related, ...item.paragraphs]
      : item.contentType === 'research'
        ? [item.author, item.publication, item.year]
        : [
            ...item.instructions,
            ...item.fields,
            ...(item.items ?? []),
            item.select,
            ...(item.options ?? []),
          ]
  const key = links[item.id] ?? item.id
  const map = new Map<string, number>()
  const add = (raw: string, weight: number) => {
    for (const t of tokens(raw)) map.set(t, Math.max(map.get(t) ?? 0, weight))
  }
  add(item.title, 15)
  add(aliases[key] ?? '', item.id === key ? 12 : 9)
  add(item.description, 7)
  add(sections[item.category], 4)
  add(text.join(' '), item.contentType === 'research' ? 14 : 3)
  return {
    item,
    title: normalize(item.title),
    words: [...map].map(([word, weight]) => ({ word, weight, base: stem(word) })),
  }
}

export function buildSearch(items: Item[]) {
  const index = items.map(fields)
  return (query: string, kind?: Kind) => {
    const phrase = normalize(query)
    const terms = searchTerms(query).map((word) => ({ word, base: stem(word) }))
    if (!phrase) return kind ? items.filter((i) => i.contentType === kind) : items.slice()
    const scored: { score: number; item: Item }[] = []
    for (const { item, words, title } of index) {
      if (kind && item.contentType !== kind) continue
      if (title === phrase) {
        scored.push({ item, score: 1000 })
        continue
      }
      let score = 0,
        matched = 0,
        strongest = 0
      for (const { word, base } of terms) {
        let best = 0
        for (const candidate of words) {
          const { word: w, weight } = candidate
          if (weight <= best) continue
          if (w === word) best = weight
          else if (base.length >= 3 && candidate.base === base) best = Math.max(best, weight * 0.94)
          else if (word.length >= 4 && w.startsWith(word)) best = Math.max(best, weight * 0.8)
          else if (weight >= 7 && near(word, w)) best = Math.max(best, weight * 0.7)
        }
        if (best) {
          matched++
          score += best
          strongest = Math.max(strongest, best)
        }
      }
      if (!matched) continue
      // Allow conversational filler, but don't offer an unrelated article for a lone body hit.
      if (matched < terms.length && strongest < 7 && matched < 2) continue
      score += matched * 3 + (matched === terms.length ? 6 : 0)
      if (title.includes(phrase)) score += 12
      // Prefer the overview to a worksheet for an unqualified subject query.
      if (
        item.contentType === 'article' &&
        matched === terms.length &&
        terms.length > 1 &&
        strongest >= 10
      )
        score += 8
      scored.push({ item, score })
    }
    scored.sort((a, b) => b.score - a.score)
    const cutoff = Math.min(27, (scored[0]?.score ?? 0) * 0.54)
    return scored.filter((r) => r.score >= cutoff).map((r) => r.item)
  }
}
export const findMaterials = buildSearch(materials)
