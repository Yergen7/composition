// Durable Object: одна «комната» на все устройства. Держит открытые WebSocket и сообщает им об изменениях.
import { DurableObject } from 'cloudflare:workers'
import { readStock } from './stock.ts'

export class StockRoom extends DurableObject<{ DB: D1Database }> {
  // Рассылки идут по очереди, чтобы старые остатки не пришли после новых.
  private queue: Promise<void> = Promise.resolve()

  // Новое подключение со страницы (GET /api/ws).
  fetch(): Response {
    const [client, server] = Object.values(new WebSocketPair())
    // acceptWebSocket позволяет объекту «засыпать», не разрывая соединения.
    this.ctx.acceptWebSocket(server)
    // Пока страница подключалась, что-то могло измениться: просим её перечитать список.
    server.send(JSON.stringify({ type: 'products' }))
    return new Response(null, { status: 101, webSocket: client })
  }

  // Worker вызывает это после изменения: 'stock' — поменялись только остатки, 'products' — сами товары.
  publish(what: 'stock' | 'products') {
    this.queue = this.queue
      .then(async () => {
        const message = JSON.stringify(
          what === 'stock' ? { type: what, stock: await readStock(this.env.DB) } : { type: what },
        )
        for (const socket of this.ctx.getWebSockets()) {
          try {
            socket.send(message)
          } catch {
            // это соединение уже закрывается
          }
        }
      })
      .catch((error: unknown) => console.error('не удалось разослать изменения', error))
    return this.queue
  }
}
