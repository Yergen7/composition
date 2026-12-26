// Поиск картинки в интернете («Найти в интернете»): типы Worker'а и страницы.
import type { ReviewVerdict } from './image-review.ts'
import type { ImageCredit } from './inventory.ts'

/** Картинка подходит, если её оценка не ниже этой (из 10) и это тот же вид товара */
export const SUITABLE = 6

export type Candidate = {
  /** Год, когда файл загрузили на Commons */
  year: number
  /** Адрес картинки на нашем сайте (Worker берёт её с Wikimedia Commons) */
  thumbUrl: string
  credit: ImageCredit
  /** Оценка модели, 0–10 */
  score: number
  verdict: ReviewVerdict
  comment: string
}

export type SearchResult = {
  /** Запросы, которые модель составила по названию: сначала точный, потом общий */
  queries: string[]
  candidates: Candidate[]
  /** Номер выбранной картинки; null — ничего не подошло */
  best: number | null
  message: string
}
