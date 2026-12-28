// Types shared by the Worker API and the React app.

/** Откуда картинка, если она найдена в интернете (Icecat или Wikimedia Commons) */
export type ImageCredit = {
  title: string
  author: string
  license: string
  /** Ссылка на текст лицензии, если она есть */
  licenseUrl: string
  /** Страница товара в Icecat или файла на Wikimedia Commons */
  sourceUrl: string
  /** true — картинку улучшила нейросеть (фон и свет) */
  changed: boolean
}

export type Product = {
  id: string
  sku: string
  name: string
  /** Марка и код модели от производителя: по ним ищется точная картинка. Пусто — неизвестны */
  brand: string
  model: string
  description: string
  category: string
  /** Units currently in the warehouse */
  stock: number
  /** Reorder threshold: below it the product counts as low stock */
  minStock: number
  /** Price per unit, KZT */
  price: number
  location: string
  /** One of COLORS, or empty when unknown */
  color: string
  /** Changes with every new picture, so browsers and KV never serve the old one */
  imageVersion: string
  /** Автор и лицензия картинки; null — своя или нарисованная нейросетью */
  imageCredit: ImageCredit | null
}

export type InventoryResponse = {
  products: Product[]
}

/** Colors offered by the product editor */
export const COLORS = ['Чёрный', 'Белый', 'Серый', 'Красный', 'Оранжевый', 'Жёлтый', 'Зелёный', 'Синий', 'Розовый']

/** What the product editor can change */
export type ProductFields = Pick<
  Product,
  'name' | 'brand' | 'model' | 'description' | 'category' | 'price' | 'color' | 'stock' | 'minStock'
>

export type FieldErrors = Partial<Record<keyof ProductFields | 'image', string>>

export const MAX_DESCRIPTION = 2000

export const imageUrl = (product: Pick<Product, 'id' | 'imageVersion'>) =>
  `/api/images/${product.id}?${product.imageVersion ? `image=${product.imageVersion}` : 'v=2'}`

const isCount = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0

// Одни и те же проверки для страницы и для Worker'а. Проверяются только переданные поля.
export function validateProduct(fields: Partial<Record<keyof ProductFields, unknown>>): FieldErrors {
  const errors: FieldErrors = {}
  const { name, brand, model, description, category, price, color, stock, minStock } = fields

  if ('name' in fields) {
    if (typeof name !== 'string' || !name.trim()) errors.name = 'Введите название'
    else if (name.trim().length > 300) errors.name = 'Не длиннее 300 знаков'
  }
  if ('brand' in fields && (typeof brand !== 'string' || brand.trim().length > 60)) errors.brand = 'Не длиннее 60 знаков'
  if ('model' in fields && (typeof model !== 'string' || model.trim().length > 60)) errors.model = 'Не длиннее 60 знаков'
  if ('category' in fields) {
    if (typeof category !== 'string' || !category.trim()) errors.category = 'Укажите категорию'
    // «Все» занято кнопкой фильтра.
    else if (category.trim() === 'Все') errors.category = 'Название «Все» занято фильтром'
    else if (category.trim().length > 100) errors.category = 'Не длиннее 100 знаков'
  }
  if ('description' in fields) {
    if (typeof description !== 'string') errors.description = 'Описание должно быть текстом'
    else if (description.length > MAX_DESCRIPTION) errors.description = `Не длиннее ${MAX_DESCRIPTION} знаков`
  }
  if ('color' in fields && color !== '' && !COLORS.includes(color as string)) {
    errors.color = 'Выберите цвет из списка'
  }
  if ('price' in fields && !isCount(price)) {
    errors.price = (price as number) < 0 ? 'Цена не может быть отрицательной' : 'Введите цену целым числом'
  }
  if ('stock' in fields && !isCount(stock)) {
    errors.stock = (stock as number) < 0 ? 'Остаток не может быть отрицательным' : 'Введите целое число'
  }
  if ('minStock' in fields && !isCount(minStock)) {
    errors.minStock = (minStock as number) < 0 ? 'Минимум не может быть отрицательным' : 'Введите целое число'
  }
  return errors
}
