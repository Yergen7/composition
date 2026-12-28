// Товары в D1 (таблицы products и stock) и их картинки в KV.
import { validateProduct, type FieldErrors, type ImageCredit, type Product, type ProductFields } from '../shared/inventory.ts'
import { imageKey } from '../shared/product-image.ts'
import { readUpload, type Upload } from './upload.ts'

type Env = { DB: D1Database; IMAGES: KVNamespace }

const SELECT = `SELECT p.id, p.sku, p.name, p.brand, p.model, p.description, p.category, COALESCE(s.qty, 0) AS stock,
    p.min_stock AS minStock, p.price, p.location, p.color, p.image_version AS imageVersion,
    p.image_credit AS imageCredit
  FROM products p LEFT JOIN stock s ON s.product_id = p.id`

// В базе автор картинки лежит текстом (JSON), на страницу уходит объектом.
type Row = Omit<Product, 'imageCredit'> & { imageCredit: string }

function parseCredit(text: string): ImageCredit | null {
  if (!text) return null
  try {
    return JSON.parse(text) as ImageCredit
  } catch {
    return null
  }
}

const toProduct = (row: Row): Product => ({ ...row, imageCredit: parseCredit(row.imageCredit) })

export async function readProducts(db: D1Database) {
  const { results } = await db.prepare(`${SELECT} ORDER BY p.sort`).all<Row>()
  return results.map(toProduct)
}

export async function readProduct(db: D1Database, id: string) {
  const row = await db.prepare(`${SELECT} WHERE p.id = ?1`).bind(id).first<Row>()
  return row ? toProduct(row) : null
}

// Какие поля можно менять и в каких колонках они лежат (остаток — отдельно, в таблице stock).
const COLUMNS = {
  name: 'name',
  brand: 'brand',
  model: 'model',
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

const SOURCES = ['https://icecat.biz/', 'https://commons.wikimedia.org/wiki/']

// Данные об авторе приходят со страницы, поэтому проверяем каждое поле. undefined — данные испорчены.
function checkCredit(value: unknown): ImageCredit | null | undefined {
  if (value === null || value === undefined) return null
  if (typeof value !== 'object') return undefined
  const raw = value as Record<string, unknown>
  const text = (field: unknown, max: number) => (typeof field === 'string' && field.length <= max ? field.trim() : null)
  const title = text(raw.title, 200)
  const author = text(raw.author, 200)
  const license = text(raw.license, 100)
  const licenseUrl = text(raw.licenseUrl, 300)
  const sourceUrl = text(raw.sourceUrl, 500)
  if (title === null || author === null || license === null || licenseUrl === null || sourceUrl === null) return undefined
  if (!license || !SOURCES.some((source) => sourceUrl.startsWith(source))) return undefined
  if (licenseUrl && !licenseUrl.startsWith('https://')) return undefined
  if (typeof raw.changed !== 'boolean') return undefined
  return { title, author, license, licenseUrl, sourceUrl, changed: raw.changed }
}

const badCredit = () => invalid({ image: 'Неверные данные об авторе картинки' })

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

  const fields = pickFields({ brand: '', model: '', description: '', color: '', minStock: 0, ...upload.data })
  // Обязательные поля проверяются, даже если их не прислали.
  const errors = validateProduct({ name: '', category: '', price: NaN, stock: NaN, ...fields })
  if (Object.keys(errors).length) return invalid(errors)
  const input = fields as ProductFields
  const credit = checkCredit(upload.data.credit)
  if (credit === undefined) return badCredit()

  const id = crypto.randomUUID()
  const version = upload.image ? await saveImage(env.IMAGES, id, upload.image) : ''

  // batch выполняется одной транзакцией: товар и его остаток появляются вместе.
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO products (id, sku, name, description, category, min_stock, price, location, color, image_version, image_credit, sort, brand, model)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, '—', ?8, ?9, ?10, ?11, ?12, ?13)`,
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
      upload.image && credit ? JSON.stringify(credit) : '',
      -Date.now(), // новые товары — в начале списка
      input.brand,
      input.model,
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

  const credit = checkCredit(upload.data.credit)
  if (credit === undefined) return badCredit()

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
    // Новая картинка: автор берётся от неё. У своей и нарисованной автора нет, прежний стирается.
    columns.push('image_credit')
    values.push(credit ? JSON.stringify(credit) : '')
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
