// Картинки товаров хранятся в KV (привязка IMAGES).
import { imageKey, productImage } from '../shared/product-image.ts'

export async function getImage(id: string, env: { DB: D1Database; IMAGES: KVNamespace }, ctx: ExecutionContext) {
  let svg = await env.IMAGES.get(imageKey(id))

  if (svg === null) {
    // У товара из формы картинки ещё нет: рисуем при первом показе и сохраняем в KV.
    const product = await env.DB.prepare('SELECT name, category FROM products WHERE id = ?1')
      .bind(id)
      .first<{ name: string; category: string }>()
    if (!product) return new Response(null, { status: 404 })
    svg = productImage(product)
    ctx.waitUntil(env.IMAGES.put(imageKey(id), svg))
  }

  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
      // Картинке не нужны скрипты: даже открытая отдельно, она ничего не выполнит.
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
