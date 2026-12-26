// Картинки товаров: отдаём сохранённые из KV и готовим новые для предпросмотра в редакторе.
import { validateProduct } from '../shared/inventory.ts'
import { imageKey, productImage } from '../shared/product-image.ts'
import { generatePhoto, improvePhotoRetrying, type AiRunner } from './ai-image.ts'
import { readProduct } from './products-api.ts'
import { imageType, readUpload } from './upload.ts'

type Env = { DB: D1Database; IMAGES: KVNamespace }

// GET /api/images/:id — адрес меняется вместе с картинкой (?image=метка).
export async function getImage(id: string, version: string, env: Env) {
  const stored = await env.IMAGES.getWithMetadata<{ type?: string }>(imageKey(id, version), 'arrayBuffer')
  // У нарисованных заранее картинок из прайса нет пометки о типе: это SVG.
  if (stored.value) return respond(stored.value, stored.metadata?.type ?? 'image/svg+xml; charset=utf-8')

  // Картинку не выбрали: показываем нарисованный значок и не запоминаем его.
  const product = await readProduct(env.DB, id)
  if (!product) return new Response(null, { status: 404 })
  return respond(productImage(product), 'image/svg+xml; charset=utf-8', 'no-store')
}

// POST /api/images/preview — только показывает результат. В KV ничего не пишется.
export async function previewImage(request: Request, ai: AiRunner) {
  const upload = await readUpload(request)
  if (upload instanceof Response) return upload

  const { mode, name, description = '', category = '', color = '' } = upload.data as Record<string, string>
  try {
    let photo: Uint8Array<ArrayBuffer>
    if (mode === 'improve') {
      if (!upload.image) return Response.json({ error: 'Сначала выберите фото' }, { status: 400 })
      photo = await improvePhotoRetrying(ai, new Blob([upload.image.bytes], { type: upload.image.type }))
    } else {
      const errors = validateProduct({ name, description, color })
      if (Object.keys(errors).length) return Response.json({ errors }, { status: 400 })
      photo = await generatePhoto(ai, { name: name.trim(), description, category, color })
    }
    return respond(photo, imageType(photo) ?? 'image/jpeg', 'no-store')
  } catch (error) {
    console.error('Workers AI не нарисовал картинку', error)
    const limit = String(error).includes('4006')
    // 3030 — собственный фильтр нейросети: иногда он срабатывает и на безобидных картинках.
    const flagged = String(error).includes('3030')
    return Response.json(
      {
        error: limit
          ? 'Кончился дневной лимит нейросети, попробуйте завтра'
          : flagged
            ? 'Нейросеть отказалась обрабатывать эту картинку: сработал её собственный фильтр. Возьмите другую или оставьте как есть.'
            : 'Нейросеть не ответила, попробуйте ещё раз',
      },
      { status: 502 },
    )
  }
}

export function respond(body: BodyInit, type: string, cache = 'public, max-age=86400') {
  return new Response(body, {
    headers: {
      'Content-Type': type,
      'Cache-Control': cache,
      // Картинке не нужны скрипты: даже открытая отдельно, она ничего не выполнит.
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
