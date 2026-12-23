// Durable Object: одна «комната» на все устройства. Держит открытые WebSocket и рассылает им остатки.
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
    // Только что подключившемуся сразу отправляем текущие остатки.
    this.ctx.waitUntil(this.send(() => [server]))
    return new Response(null, { status: 101, webSocket: client })
  }

  // Worker вызывает это после изменения остатков.
  publish() {
    return this.send(() => this.ctx.getWebSockets())
  }

  private send(sockets: () => WebSocket[]) {
    this.queue = this.queue
      .then(async () => {
        const message = JSON.stringify(await readStock(this.env.DB))
        for (const socket of sockets()) {
          try {
            socket.send(message)
          } catch {
            // это соединение уже закрывается
          }
        }
      })
      .catch((error: unknown) => console.error('не удалось разослать остатки', error))
    return this.queue
  }
}
