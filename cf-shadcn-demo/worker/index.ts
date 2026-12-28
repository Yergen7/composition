import type { InventoryResponse } from '../shared/inventory.ts'
import type { AiRunner } from './ai-image.ts'
import { askAssistant } from './assistant.ts'
import { foundImage, searchImages } from './image-search.ts'
import { reviewImage } from './image-review.ts'
import { getImage, previewImage } from './images.ts'
import { createProduct, deleteProduct, readProducts, updateProduct } from './products-api.ts'
import { changeStock, getStock } from './stock.ts'
import type { StockRoom } from './stock-room.ts'

export { StockRoom } from './stock-room.ts'

// Привязки из cloudflare.config.ts.
type Env = { DB: D1Database; IMAGES: KVNamespace; AI: Ai; ICECAT_USER: string }
// Классы, которые Worker сам экспортирует, доступны через ctx.exports.
type Context = ExecutionContext & { exports: { StockRoom: DurableObjectNamespace<StockRoom> } }

export default {
  async fetch(request: Request, env: Env, ctx: Context): Promise<Response> {
    const url = new URL(request.url)
    const { method } = request
    const path = url.pathname
    const room = () => ctx.exports.StockRoom.getByName('main')

    // После удачного изменения сообщаем всем открытым страницам. Ответ отдаём, не дожидаясь рассылки.
    const announce = (response: Response, what: 'stock' | 'products') => {
      if (response.ok) ctx.waitUntil(room().publish(what))
      return response
    }

    // WebSocket: страница подписывается на изменения.
    if (path === '/api/ws') {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Нужен WebSocket', { status: 426 })
      return room().fetch(request)
    }

    if (path === '/api/images/search' && method === 'POST') return searchImages(request, env.AI as unknown as AiRunner, env.ICECAT_USER)
    if (path === '/api/images/found' && method === 'GET') return foundImage(request)
    if (path === '/api/images/review' && method === 'POST') return reviewImage(request, env.AI as unknown as AiRunner)
    if (path === '/api/images/preview' && method === 'POST') return previewImage(request, env.AI as unknown as AiRunner)
    if (path.startsWith('/api/images/') && method === 'GET') {
      return getImage(path.slice('/api/images/'.length), url.searchParams.get('image') ?? '', env)
    }

    if (path === '/api/assistant' && method === 'POST') return askAssistant(request, env.DB, env.AI as unknown as AiRunner)

    if (path === '/api/inventory' && method === 'GET') {
      return Response.json({ products: await readProducts(env.DB) } satisfies InventoryResponse)
    }

    if (path === '/api/products' && method === 'POST') return announce(await createProduct(request, env), 'products')
    if (path.startsWith('/api/products/')) {
      const id = path.slice('/api/products/'.length)
      if (method === 'PATCH') return announce(await updateProduct(id, request, env), 'products')
      if (method === 'DELETE') return announce(await deleteProduct(id, env), 'products')
    }

    if (path === '/api/stock' && method === 'GET') return getStock(env.DB)
    if (path === '/api/stock' && method === 'POST') return announce(await changeStock(request, env.DB), 'stock')

    return new Response(null, { status: 404 })
  },
}
