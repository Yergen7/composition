// POST /api/assistant — вопрос о складе. Модель сама ничего не знает о товарах:
// она может только вызвать find_products, а искать и проверять аргументы — работа этого кода.
import { MAX_QUESTION, type AssistantCall, type AssistantProduct, type AssistantReply } from '../shared/assistant.ts'
import type { AiRunner } from './ai-image.ts'

const MODEL = '@cf/google/gemma-4-26b-a4b-it'
const MAX_CALLS = 3 // вызовов функции на один вопрос
const DAILY_LIMIT = 100 // вопросов в сутки на весь сайт
const SHOWN = 20 // сколько найденных товаров получает модель

const TOOL = {
  type: 'function',
  function: {
    name: 'find_products',
    description:
      'Ищет товары на складе. Все параметры необязательны и применяются вместе. Возвращает, сколько товаров найдено, ' +
      `и до ${SHOWN} из них, начиная с самых дешёвых.`,
    parameters: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: 'Часть названия или категории, лучше короткая основа слова: «мыш», «монитор», «DDR4», «Genius»',
        },
        max_price: { type: 'integer', description: 'Цена не дороже этой, в тенге. Для «дешевле 1500» передай 1499' },
        max_stock: { type: 'integer', description: 'Остаток не больше, в штуках' },
      },
      additionalProperties: false,
    },
  },
}

const systemPrompt = (categories: string[]) =>
  [
    'Ты помощник склада магазина компьютерной техники. Отвечай по-русски, коротко, обычным текстом без разметки.',
    'О товарах, ценах и остатках ты знаешь только то, что вернула функция find_products. Ничего не придумывай.',
    'Называя товар, не пиши его название, цену и остаток сам: вставь метку [[id]] с id из результата функции.',
    'На месте метки человек увидит ссылку с названием, ценой и остатком. Каждый товар — с новой строки.',
    'На любой вопрос о товарах, наличии или ценах сначала вызови функцию, даже если уверен, что такого товара нет.',
    'Если функция ничего не нашла, так и скажи.',
    `Поисков не больше ${MAX_CALLS} на вопрос. Задавай в функции только те условия, о которых спросили.`,
    `Категории склада: ${categories.join(', ')}.`,
  ].join('\n')

type ToolCall = { id: string; type: 'function'; function: { name: string; arguments: string } }
type ModelReply = { choices?: { message?: { content?: string | null; tool_calls?: ToolCall[] } }[] }
type Found = AssistantProduct & { category: string }
type Args = { text?: string; maxPrice?: number; maxStock?: number }

// Аргументам модели не верим: проверяем тип и диапазон каждого.
function checkArgs(json: string): Args | string {
  let raw: unknown
  try {
    raw = JSON.parse(json || '{}')
  } catch {
    return 'аргументы не разбираются как JSON'
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return 'аргументы должны быть объектом'

  const args: Args = {}
  for (const [key, value] of Object.entries(raw)) {
    if (value === null || value === '') continue
    if (key === 'text') {
      if (typeof value !== 'string' || value.length > 100) return 'text должен быть строкой не длиннее 100 знаков'
      args.text = value.trim()
    } else if (key === 'max_price' || key === 'max_stock') {
      if (!Number.isSafeInteger(value) || (value as number) < 0) return `${key} должен быть целым числом от 0`
      args[key === 'max_price' ? 'maxPrice' : 'maxStock'] = value as number
    } else {
      return `неизвестный аргумент ${key.slice(0, 30)}`
    }
  }
  return args
}

const isJson = (text: string) => {
  try {
    JSON.parse(text)
    return true
  } catch {
    return false
  }
}

const normalize = (text: string) => text.toLocaleLowerCase('ru').replaceAll('ё', 'е')

async function findProducts(db: D1Database, { text, maxPrice, maxStock }: Args) {
  const { results } = await db
    .prepare(
      `SELECT p.id, p.name, p.category, p.price, COALESCE(s.qty, 0) AS stock
       FROM products p LEFT JOIN stock s ON s.product_id = p.id
       WHERE (?1 IS NULL OR p.price <= ?1) AND (?2 IS NULL OR COALESCE(s.qty, 0) <= ?2)
       ORDER BY p.price`,
    )
    .bind(maxPrice ?? null, maxStock ?? null)
    .all<Found>()

  if (!text) return results
  // Текст сравниваем здесь: LIKE в D1 не различает регистр только для латиницы, а не для русских букв.
  const query = normalize(text)
  return results.filter((p) => normalize(p.name).includes(query) || normalize(p.category).includes(query))
}

// Вопрос засчитывается одним запросом, поэтому два одновременных не проскочат мимо лимита.
async function takeQuestion(db: D1Database) {
  const row = await db
    .prepare(
      `INSERT INTO assistant_usage (day, questions) VALUES (?1, 1)
       ON CONFLICT (day) DO UPDATE SET questions = questions + 1 WHERE questions < ?2
       RETURNING questions`,
    )
    .bind(new Date().toISOString().slice(0, 10), DAILY_LIMIT) // сутки по UTC
    .first()
  return row !== null
}

async function answer(question: string, db: D1Database, ai: AiRunner): Promise<AssistantReply> {
  const { results: categories } = await db
    .prepare('SELECT DISTINCT category FROM products ORDER BY category')
    .all<{ category: string }>()
  const messages: object[] = [
    { role: 'system', content: systemPrompt(categories.map((row) => row.category)) },
    { role: 'user', content: question },
  ]
  const calls: AssistantCall[] = []
  const seen = new Map<string, AssistantProduct>()
  let text = ''
  let cut = false // модель хотела искать дольше, чем разрешено

  for (;;) {
    const reply = (await ai.run(MODEL, {
      messages,
      // Поиски кончились — функцию модели больше не даём.
      ...(calls.length < MAX_CALLS && { tools: [TOOL], tool_choice: 'auto' }),
      chat_template_kwargs: { enable_thinking: false }, // режим размышления выключен
      temperature: 0.2,
      max_completion_tokens: 700,
    })) as ModelReply
    const message = reply.choices?.[0]?.message
    // Модель может попросить несколько вызовов сразу: лишние сверх лимита не выполняются.
    const wanted = message?.tool_calls ?? []
    const toolCalls = wanted.slice(0, MAX_CALLS - calls.length)
    if (wanted.length > toolCalls.length) cut = true
    if (!toolCalls.length) {
      text = message?.content ?? ''
      break
    }

    // Испорченные аргументы обратно не отправляем: на таком сообщении модель отвечает ошибкой.
    messages.push({
      role: 'assistant',
      content: message?.content ?? '',
      tool_calls: toolCalls.map(({ id, type, function: { name, arguments: json } }) => ({
        id,
        type,
        function: { name, arguments: isJson(json) ? json : '{}' },
      })),
    })
    for (const call of toolCalls) {
      const { name, arguments: json } = call.function
      const args = name === TOOL.function.name ? checkArgs(json) : 'такой функции нет'
      const entry: AssistantCall = { name: name.slice(0, 50), args: json.slice(0, 300), found: 0 }
      let result: object
      if (typeof args === 'string') {
        entry.error = args
        result = { error: args }
      } else {
        const found = await findProducts(db, args)
        const shown = found.slice(0, SHOWN)
        for (const { id, name, price, stock } of shown) seen.set(id, { id, name, price, stock })
        entry.found = found.length
        result = { found: found.length, products: shown }
      }
      calls.push(entry)
      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) })
    }
    if (calls.length === MAX_CALLS) {
      messages.push({
        role: 'user',
        content: 'Поиски закончились. Ответь на мой вопрос по тому, что найдено, метками [[id]]. Чего не искал — так и напиши.',
      })
    }
  }

  // Без поиска тексту модели верить нечему: в нём могли бы оказаться выдуманные товары.
  if (!calls.length) {
    return { answer: 'Я отвечаю только по товарам склада. Например: «Какие мыши дешевле 1500?»', products: [], calls }
  }
  if (!seen.size) {
    const failed = calls.every((call) => call.error)
    return {
      answer: failed ? 'Не получилось выполнить поиск. Спросите по-другому.' : 'На складе ничего не нашлось.',
      products: [],
      calls,
    }
  }

  // Когда искать уже нельзя, модель иногда пишет вызов функции прямо в тексте: убираем его.
  const withoutCalls = text.replace(/<\|tool_call>[\s\S]*?(<tool_call\|>|$)/g, '')
  if (withoutCalls !== text) cut = true

  // Оставляем только метки товаров, которые действительно вернула функция.
  const mentioned = new Set<string>()
  const clean = withoutCalls
    .replaceAll('**', '')
    .replace(/\[\[([^\]]*)\]\]/g, (_, id: string) => {
      if (!seen.has(id)) return ''
      mentioned.add(id)
      return `[[${id}]]`
    })
    .trim()
  // Модель не расставила меток — показываем всё найденное списком.
  const products = mentioned.size ? [...mentioned].map((id) => seen.get(id)!) : [...seen.values()].slice(0, SHOWN)
  const note = cut ? `\n\nНа один вопрос — не больше ${MAX_CALLS} поисков. Об остальном спросите отдельно.` : ''

  return { answer: (clean || 'Вот что нашлось:') + note, products, calls }
}

export async function askAssistant(request: Request, db: D1Database, ai: AiRunner) {
  const fail = (error: string, status: number) => Response.json({ error }, { status })

  if (Number(request.headers.get('Content-Length')) > 8192) return fail('Слишком длинный вопрос', 413)
  const body = (await request.json().catch(() => null)) as { question?: unknown } | null
  const question = typeof body?.question === 'string' ? body.question.trim() : ''
  if (!question) return fail('Напишите вопрос', 400)
  if (question.length > MAX_QUESTION) return fail(`Вопрос не длиннее ${MAX_QUESTION} символов`, 400)

  if (!(await takeQuestion(db))) return fail(`На сегодня вопросы кончились (${DAILY_LIMIT} в сутки на весь сайт)`, 429)

  try {
    return Response.json((await answer(question, db, ai)) satisfies AssistantReply)
  } catch (error) {
    console.error('помощник не ответил', error)
    const limit = String(error).includes('4006')
    return fail(limit ? 'Кончился дневной лимит нейросети, попробуйте завтра' : 'Помощник не ответил, попробуйте ещё раз', 502)
  }
}
