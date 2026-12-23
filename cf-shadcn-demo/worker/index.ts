import type { InventoryResponse } from '../shared/inventory.ts'
import { getImage } from './images.ts'
import { addProduct, readNewProducts } from './new-products.ts'
import { products } from './products.ts'
import { changeStock, getStock, readStock } from './stock.ts'
import type { StockRoom } from './stock-room.ts'

export { StockRoom } from './stock-room.ts'

// Привязки из cloudflare.config.ts.
type Env = { DB: D1Database; IMAGES: KVNamespace; AI: Ai }
// Классы, которые Worker сам экспортирует, доступны через ctx.exports.
type Context = ExecutionContext & { exports: { StockRoom: DurableObjectNamespace<StockRoom> } }

export default {
  async fetch(request: Request, env: Env, ctx: Context): Promise<Response> {
    const url = new URL(request.url)
    const room = () => ctx.exports.StockRoom.getByName('main')

    // WebSocket: страница подписывается на изменения остатков.
    if (url.pathname === '/api/ws') {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Нужен WebSocket', { status: 426 })
      return room().fetch(request)
    }

    if (url.pathname.startsWith('/api/images/') && request.method === 'GET') {
      return getImage(url.pathname.slice('/api/images/'.length), env, ctx)
    }

    // Все товары с текущими остатками из базы: сначала добавленные через форму, потом из прайса.
    if (url.pathname === '/api/inventory' && request.method === 'GET') {
      const [added, stock] = await Promise.all([readNewProducts(env.DB), readStock(env.DB)])
      const catalog = products.map((p) => ({ ...p, stock: stock[p.id] ?? p.stock }))
      return Response.json({ products: [...added, ...catalog] } satisfies InventoryResponse)
    }

    if (url.pathname === '/api/products' && request.method === 'POST') {
      return addProduct(request, env.DB)
    }

    if (url.pathname === '/api/stock' && request.method === 'GET') {
      return getStock(env.DB)
    }

    if (url.pathname === '/api/stock' && request.method === 'POST') {
      const response = await changeStock(request, env.DB)
      // Ответ отдаём сразу, а рассылка остальным идёт следом.
      if (response.ok) ctx.waitUntil(room().publish())
      return response
    }

    return new Response(null, { status: 404 })
  },
}
