import type { InventoryResponse } from '../shared/inventory.ts'
import { products } from './products.ts'

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)

    if (url.pathname === '/api/inventory' && request.method === 'GET') {
      return Response.json({ products } satisfies InventoryResponse)
    }

    return new Response(null, { status: 404 })
  },
}
