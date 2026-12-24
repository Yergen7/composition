// Товары в D1 (таблицы products и stock) и их картинки в KV.
import { validateProduct, type FieldErrors, type Product, type ProductFields } from '../shared/inventory.ts'
import { imageKey } from '../shared/product-image.ts'
import { readUpload, type Upload } from './upload.ts'

type Env = { DB: D1Database; IMAGES: KVNamespace }

const SELECT = `SELECT p.id, p.sku, p.name, p.description, p.category, COALESCE(s.qty, 0) AS stock,
    p.min_stock AS minStock, p.price, p.location, p.color, p.image_version AS imageVersion
  FROM products p LEFT JOIN stock s ON s.product_id = p.id`

export async function readProducts(db: D1Database) {
  const { results } = await db.prepare(`${SELECT} ORDER BY p.sort`).all<Product>()
  return results
}

export const readProduct = (db: D1Database, id: string) =>
  db.prepare(`${SELECT} WHERE p.id = ?1`).bind(id).first<Product>()

// Какие поля можно менять и в каких колонках они лежат (остаток — отдельно, в таблице stock).
const COLUMNS = {
  name: 'name',
  description: 'description',
  category: 'category',
  price: 'price',
  color: 'color',
  minStock: 'min_stock',
} as const

const invalid = (errors: FieldErrors) => Response.json({ errors }, { status: 400 })
const notFound = () => Response.json({ error: 'Товар не найден: возможно, его уже удалили' }, { status: 404 })

// Берёт из присланного только известные поля и убирает пробелы по краям.
function pickFields(data: Record<string, unknown>) {
  const fields: Partial<Record<keyof ProductFields, unknown>> = {}
  for (const key of [...Object.keys(COLUMNS), 'stock'] as (keyof ProductFields)[]) {
    const value = data[key]
    if (value !== undefined) fields[key] = typeof value === 'string' ? value.trim() : value
  }
  return fields
}

async function saveImage(kv: KVNamespace, id: string, image: Upload) {
  // Новый ключ на каждую картинку: его ещё никто не читал, поэтому старая копия нигде не застрянет.
  const version = crypto.randomUUID().slice(0, 8)
  await kv.put(imageKey(id, version), image.bytes, { metadata: { type: image.type } })
  return version
}

// POST /api/products
export async function createProduct(request: Request, env: Env) {
  const upload = await readUpload(request)
  if (upload instanceof Response) return upload

  const fields = pickFields({ description: '', color: '', minStock: 0, ...upload.data })
  // Обязательные поля проверяются, даже если их не прислали.
  const errors = validateProduct({ name: '', category: '', price: NaN, stock: NaN, ...fields })
  if (Object.keys(errors).length) return invalid(errors)
  const input = fields as ProductFields

  const id = crypto.randomUUID()
  const version = upload.image ? await saveImage(env.IMAGES, id, upload.image) : ''

  // batch выполняется одной транзакцией: товар и его остаток появляются вместе.
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO products (id, sku, name, description, category, min_stock, price, location, color, image_version, sort)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, '—', ?8, ?9, ?10)`,
    ).bind(
      id,
      `NEW-${id.slice(0, 8).toUpperCase()}`,
      input.name,
      input.description,
      input.category,
      input.minStock,
      input.price,
      input.color,
      version,
      -Date.now(), // новые товары — в начале списка
    ),
    env.DB.prepare('INSERT INTO stock (product_id, qty) VALUES (?1, ?2)').bind(id, input.stock),
  ])

  return Response.json(await readProduct(env.DB, id), { status: 201 })
}

// PATCH /api/products/:id — меняются только присланные поля,
// поэтому правка названия не затирает остаток, изменённый кнопками на другом устройстве.
export async function updateProduct(id: string, request: Request, env: Env) {
  const upload = await readUpload(request)
  if (upload instanceof Response) return upload

  const fields = pickFields(upload.data)
  const errors = validateProduct(fields)
  if (Object.keys(errors).length) return invalid(errors)

  const current = await readProduct(env.DB, id)
  if (!current) return notFound()

  const columns: string[] = []
  const values: unknown[] = []
  for (const [field, column] of Object.entries(COLUMNS)) {
    const value = fields[field as keyof typeof COLUMNS]
    if (value === undefined) continue
    columns.push(column)
    values.push(value)
  }
  if (upload.image) {
    columns.push('image_version')
    values.push(await saveImage(env.IMAGES, id, upload.image))
  }

  const statements: D1PreparedStatement[] = []
  if (columns.length) {
    // Имена колонок взяты из списка выше, значения подставляет сама база.
    const set = columns.map((column, i) => `${column} = ?${i + 1}`).join(', ')
    statements.push(env.DB.prepare(`UPDATE products SET ${set} WHERE id = ?${columns.length + 1}`).bind(...values, id))
  }
  if (fields.stock !== undefined) {
    statements.push(env.DB.prepare('UPDATE stock SET qty = ?1 WHERE product_id = ?2').bind(fields.stock, id))
  }
  if (statements.length) await env.DB.batch(statements)

  // Прежняя картинка больше не нужна.
  if (upload.image) await env.IMAGES.delete(imageKey(id, current.imageVersion))

  return Response.json(await readProduct(env.DB, id))
}

// DELETE /api/products/:id
export async function deleteProduct(id: string, env: Env) {
  const current = await readProduct(env.DB, id)
  if (!current) return notFound()

  await env.DB.batch([
    env.DB.prepare('DELETE FROM products WHERE id = ?1').bind(id),
    env.DB.prepare('DELETE FROM stock WHERE product_id = ?1').bind(id),
  ])
  await env.IMAGES.delete(imageKey(id, current.imageVersion))

  return new Response(null, { status: 204 })
}
