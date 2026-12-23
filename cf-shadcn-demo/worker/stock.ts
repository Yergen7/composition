// Общие остатки в базе D1 (таблица stock).
import type { D1Database } from '@cloudflare/workers-types'

// Все остатки в виде { "id товара": число }.
export async function readStock(db: D1Database) {
  const { results } = await db
    .prepare('SELECT product_id, qty FROM stock')
    .all<{ product_id: string; qty: number }>()
  return Object.fromEntries(results.map((row) => [row.product_id, row.qty]))
}

// GET /api/stock
export async function getStock(db: D1Database) {
  return Response.json(await readStock(db))
}

// POST /api/stock с телом { "id": "6", "delta": 5 }: delta — любое целое число, со знаком.
export async function changeStock(request: Request, db: D1Database) {
  const body = (await request.json().catch(() => null)) as { id?: unknown; delta?: unknown } | null
  const id = body?.id
  const delta = body?.delta
  if (typeof id !== 'string' || typeof delta !== 'number' || !Number.isSafeInteger(delta)) {
    return Response.json({ error: 'Нужны id (строка) и delta (целое число)' }, { status: 400 })
  }

  // Считает сама база, одним запросом: два одновременных нажатия не затрут друг друга.
  // MAX(..., 0) не даёт остатку уйти в минус.
  const { meta } = await db
    .prepare('UPDATE stock SET qty = MAX(qty + ?1, 0) WHERE product_id = ?2')
    .bind(delta, id)
    .run()
  if (meta.changes === 0) {
    return Response.json({ error: 'Товар не найден' }, { status: 404 })
  }

  return getStock(db)
}
