// Типы помощника «Спросите склад», общие для Worker и React.

export const MAX_QUESTION = 500

export type AssistantProduct = { id: string; name: string; price: number; stock: number }

/** Одна строка журнала: что модель вызвала и сколько нашлось */
export type AssistantCall = {
  name: string
  /** Аргументы так, как их прислала модель */
  args: string
  found: number
  /** Почему вызов не выполнен, если код его отклонил */
  error?: string
}

export type AssistantReply = {
  /** Текст модели; на месте товара стоит метка [[id]] */
  answer: string
  /** Товары из ответа: названия, цены и остатки взяты из базы */
  products: AssistantProduct[]
  calls: AssistantCall[]
}
