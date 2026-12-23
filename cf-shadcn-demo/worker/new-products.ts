// Товары, добавленные через форму «Новый товар» (таблицы products и stock в D1).
import { COLORS, type NewProduct, type Product } from '../shared/inventory.ts'

// Все добавленные товары с текущими остатками, самые новые первыми.
export async function readNewProducts(db: D1Database) {
  const { results } = await db
    .prepare(
      `SELECT p.id, p.sku, p.name, p.category, s.qty AS stock, p.min_stock AS minStock, p.price, p.location, p.color
       FROM products p JOIN stock s ON s.product_id = p.id
       ORDER BY p.rowid DESC`,
    )
    .all<Product>()
  return results
}

const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0

// Проверяет тело запроса. Возвращает товар или null, если что-то не так.
function parseNewProduct(body: unknown): NewProduct | null {
  const { name, category, stock, minStock, price, color = '' } = (body ?? {}) as Record<string, unknown>
  if (typeof name !== 'string' || typeof category !== 'string') return null
  if (!isCount(stock) || !isCount(minStock) || !isCount(price)) return null
  if (typeof color !== 'string' || (color !== '' && !COLORS.includes(color))) return null
  const trimmed = { name: name.trim(), category: category.trim() }
  // «Все» занято кнопкой фильтра.
  if (!trimmed.name || !trimmed.category || trimmed.category === 'Все') return null
  if (trimmed.name.length > 300 || trimmed.category.length > 100) return null
  return { ...trimmed, stock, minStock, price, color }
}

// POST /api/products
export async function addProduct(request: Request, db: D1Database) {
  const input = parseNewProduct(await request.json().catch(() => null))
  if (!input) {
    return Response.json(
      { error: 'Нужны название, категория и целые неотрицательные остаток, минимум и цена' },
      { status: 400 },
    )
  }

  const id = crypto.randomUUID()
  const product: Product = { id, sku: `NEW-${id.slice(0, 8).toUpperCase()}`, location: '—', ...input }

  // batch выполняется одной транзакцией: товар и его остаток появляются вместе.
  await db.batch([
    db
      .prepare(
        'INSERT INTO products (id, sku, name, category, min_stock, price, location, color) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)',
      )
      .bind(
        product.id,
        product.sku,
        product.name,
        product.category,
        product.minStock,
        product.price,
        product.location,
        product.color,
      ),
    db.prepare('INSERT INTO stock (product_id, qty) VALUES (?1, ?2)').bind(product.id, product.stock),
  ])

  return Response.json(product, { status: 201 })
}
