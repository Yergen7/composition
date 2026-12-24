import { useEffect, type RefObject } from 'react'

export type Stock = Record<string, number>

// Нажатия на «−» и «+»: сколько ещё не сохранено и сколько было всего.
export type Clicks = { pending: number; total: number }

type Message = { type: 'stock'; stock: Stock } | { type: 'products' }

const INTERVAL = 5000

// Запрос к /api/stock. Без change — просто читаем остатки, с change — меняем.
export async function requestStock(change?: { id: string; delta: number }): Promise<Stock> {
  const res = await fetch('/api/stock', change && { method: 'POST', body: JSON.stringify(change) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return (await res.json()) as Stock
}

// Слушает изменения с других устройств по WebSocket.
// onStock — пришли новые остатки; onProductsChanged — изменились сами товары, список надо перечитать.
// Пока соединения нет, раз в 5 секунд перечитываем список и пробуем подключиться снова.
export function useStock(
  clicks: RefObject<Clicks>,
  onStock: (stock: Stock) => void,
  onProductsChanged: () => void,
) {
  useEffect(() => {
    let stopped = false
    let latest: Stock | null = null
    let wait: ReturnType<typeof setTimeout> | undefined
    let socket: WebSocket

    const show = () => {
      clearTimeout(wait)
      if (stopped || !latest) return
      // Свои нажатия ещё сохраняются: подождём, чтобы число не прыгало назад.
      if (clicks.current.pending > 0) wait = setTimeout(show, 300)
      else onStock(latest)
    }

    const connect = () => {
      const url = new URL('/api/ws', location.href)
      url.protocol = url.protocol.replace('http', 'ws') // http → ws, https → wss
      socket = new WebSocket(url)
      socket.onmessage = (event: MessageEvent<string>) => {
        const message = JSON.parse(event.data) as Message
        if (message.type === 'stock') {
          latest = message.stock
          show()
        } else {
          latest = null // свежий список придёт вместе с остатками
          onProductsChanged()
        }
      }
    }
    connect()
    const isOpen = () => socket.readyState === WebSocket.OPEN

    const timer = setInterval(() => {
      if (isOpen()) return // сервер пришлёт сам
      if (socket.readyState === WebSocket.CLOSED) connect()

      console.log('спрашиваю остатки')
      onProductsChanged()
    }, INTERVAL)

    // Телефон «проснулся»: соединение могло тихо оборваться, поэтому перечитываем список.
    const wake = () => {
      if (document.visibilityState !== 'visible') return
      if (socket.readyState === WebSocket.CLOSED) connect()
      onProductsChanged()
    }
    document.addEventListener('visibilitychange', wake)

    // Компонент уходит с экрана: останавливаем таймер и закрываем соединение.
    return () => {
      stopped = true
      clearTimeout(wait)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', wake)
      socket.close()
    }
  }, [clicks, onStock, onProductsChanged])
}
