// Поиск картинки в интернете («Найти в интернете»): типы Worker'а и страницы.
import type { ReviewVerdict } from './image-review.ts'
import type { ImageCredit } from './inventory.ts'

/** Картинка подходит, если её оценка не ниже этой (из 10) и это тот же вид товара */
export const SUITABLE = 6

/** Есть ли в тексте этот код модели целиком: «M10» не совпадёт с «M100», а «PRIME A520M-K» совпадёт с «Prime_A520M K» */
export function mentions(text: string, code: string) {
  const parts = code.toLowerCase().match(/[\p{L}\p{N}]+/gu)
  if (!parts) return false
  return new RegExp(`(?<![\\p{L}\\p{N}])${parts.join('[^\\p{L}\\p{N}]*')}(?![\\p{L}\\p{N}])`, 'u').test(text.toLowerCase())
}

export type Candidate = {
  source: 'icecat' | 'commons'
  /** true — марка и код модели совпали; false — похожий товар, сама такая картинка не выбирается */
  exact: boolean
  /** Год, когда файл загрузили на Commons; 0 — неизвестен */
  year: number
  /** Адрес картинки на нашем сайте (Worker берёт её с Icecat или Wikimedia Commons) */
  thumbUrl: string
  credit: ImageCredit
  /** Оценка модели, 0–10 */
  score: number
  verdict: ReviewVerdict
  comment: string
}

export type SearchResult = {
  /** По какой марке и коду искали; если в товаре их не было, модель взяла их из названия */
  identity: { brand: string; model: string }
  /** Чем кончился поиск в каталоге Icecat */
  catalog: string
  /** Запросы, которые модель составила по названию: сначала точный, потом общий. Пусто — хватило Icecat */
  queries: string[]
  candidates: Candidate[]
  /** Номер выбранной картинки; null — ничего не подошло */
  best: number | null
  message: string
}
