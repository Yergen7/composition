// Оценка картинки нейросетью, которая на неё посмотрела. Общие типы Worker'а и страницы.

export type ReviewVerdict = 'good' | 'doubtful' | 'bad'

export type ImageReview = {
  verdict: ReviewVerdict
  /** Одно-два предложения: что модель увидела на картинке */
  comment: string
}

export const verdictLabels: Record<ReviewVerdict, string> = {
  good: 'Подходит',
  doubtful: 'Есть сомнения',
  bad: 'Не подходит',
}
