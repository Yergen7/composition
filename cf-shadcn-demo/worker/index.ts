import type { D1Database } from '@cloudflare/workers-types'
import type { InventoryResponse } from '../shared/inventory.ts'
import { addProduct, readNewProducts } from './new-products.ts'
import { products } from './products.ts'
import { changeStock, getStock, readStock } from './stock.ts'

// Привязки из cloudflare.config.ts.
type Env = { DB: D1Database }

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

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
      return changeStock(request, env.DB)
    }

    return new Response(null, { status: 404 })
  },
}
