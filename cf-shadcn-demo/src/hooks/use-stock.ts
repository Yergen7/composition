import { useEffect, type RefObject } from 'react'

export type Stock = Record<string, number>

// Сколько нажатий на «−» и «+» ещё не сохранено.
export type Clicks = { pending: number }

const INTERVAL = 5000

// Запрос к /api/stock. Без change — просто читаем остатки, с change — меняем.
export async function requestStock(change?: { id: string; delta: number }): Promise<Stock> {
  const res = await fetch('/api/stock', change && { method: 'POST', body: JSON.stringify(change) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return (await res.json()) as Stock
}

// Получает свежие остатки по WebSocket и отдаёт их в onStock.
// Пока соединения нет, раз в 5 секунд спрашивает их сам и пробует подключиться снова.
export function useStock(clicks: RefObject<Clicks>, onStock: (stock: Stock) => void) {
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
        latest = JSON.parse(event.data) as Stock
        show()
      }
    }
    connect()
    const isOpen = () => socket.readyState === WebSocket.OPEN

    const timer = setInterval(async () => {
      if (isOpen()) return // сервер пришлёт сам
      if (socket.readyState === WebSocket.CLOSED) connect()

      console.log('спрашиваю остатки')
      const stock = await requestStock().catch(() => null) // нет связи — спросим в следующий раз
      if (stock && !isOpen()) {
        latest = stock
        show()
      }
    }, INTERVAL)

    // Компонент уходит с экрана: останавливаем таймер и закрываем соединение.
    return () => {
      stopped = true
      clearTimeout(wait)
      clearInterval(timer)
      socket.close()
    }
  }, [clicks, onStock])
}
