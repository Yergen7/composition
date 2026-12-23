// Картинки товаров хранятся в KV (привязка IMAGES).
import { imageKey, productImage } from '../shared/product-image.ts'
import { generatePhoto } from './ai-image.ts'

type Env = { DB: D1Database; IMAGES: KVNamespace; AI: Ai }

export async function getImage(id: string, env: Env, ctx: ExecutionContext) {
  const stored = await env.IMAGES.getWithMetadata<{ type?: string }>(imageKey(id), 'arrayBuffer')
  // У нарисованных заранее картинок из прайса нет пометки о типе: это SVG.
  if (stored.value) return respond(stored.value, stored.metadata?.type ?? 'image/svg+xml; charset=utf-8')

  // У товара из формы картинки ещё нет: просим нейросеть и сохраняем в KV.
  const product = await env.DB.prepare('SELECT name, category, color FROM products WHERE id = ?1')
    .bind(id)
    .first<{ name: string; category: string; color: string }>()
  if (!product) return new Response(null, { status: 404 })

  try {
    const photo = await generatePhoto(env.AI, product)
    const type = 'image/jpeg'
    ctx.waitUntil(env.IMAGES.put(imageKey(id), photo, { metadata: { type } }))
    return respond(photo, type)
  } catch (error) {
    // Например, кончился дневной лимит: показываем рисунок и не сохраняем, чтобы попробовать снова.
    console.error('Workers AI не нарисовал картинку', error)
    return respond(productImage(product), 'image/svg+xml; charset=utf-8', 'no-store')
  }
}

function respond(body: BodyInit, type: string, cache = 'public, max-age=86400') {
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
