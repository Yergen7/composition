import { useCallback, useEffect, useRef, useState } from 'react'
import type { InventoryResponse, NewProduct, Product } from '../../shared/inventory.ts'

type Stock = Record<string, number>

// Ответ /api/stock: остатки из общей базы. Без stock-параметров — просто читаем.
async function requestStock(change?: { id: string; delta: number }): Promise<Stock> {
  const res = await fetch('/api/stock', change && { method: 'POST', body: JSON.stringify(change) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return (await res.json()) as Stock
}

export function useInventory() {
  const [products, setProducts] = useState<Product[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  // Очередь изменений и счётчик ещё не отвеченных запросов.
  const queue = useRef<Promise<void>>(Promise.resolve())
  const pending = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/inventory', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = (await res.json()) as InventoryResponse
        setProducts(data.products)
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return
        setError(e instanceof Error ? e.message : 'Unknown error')
      })
    return () => controller.abort()
  }, [attempt])

  const retry = useCallback(() => {
    setError(null)
    setAttempt((n) => n + 1)
  }, [])

  const adjustStock = useCallback((id: string, delta: number) => {
    // Новое число показываем сразу, не дожидаясь сервера.
    setProducts(
      (current) =>
        current?.map((p) =>
          p.id === id ? { ...p, stock: Math.max(0, p.stock + delta) } : p,
        ) ?? null,
    )
    setSaveError(null)
    pending.current += 1

    // Запросы идут по очереди, чтобы ответы не обгоняли друг друга.
    queue.current = queue.current.then(async () => {
      let stock: Stock | null = null
      try {
        stock = await requestStock({ id, delta })
      } catch {
        setSaveError('Не удалось сохранить остаток. Проверьте связь и обновите страницу.')
        // Возвращаем на экран то, что на самом деле лежит в базе.
        stock = await requestStock().catch(() => null)
      }
      pending.current -= 1
      // Ответ базы применяем, только когда все нажатия отправлены.
      if (pending.current === 0 && stock) {
        const saved = stock
        setProducts((current) => current?.map((p) => ({ ...p, stock: saved[p.id] ?? p.stock })) ?? null)
      }
    })
  }, [])

  // Добавляет товар в общую базу; при ошибке бросает исключение с текстом от сервера.
  const addProduct = useCallback(async (input: NewProduct) => {
    const res = await fetch('/api/products', { method: 'POST', body: JSON.stringify(input) })
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null
      throw new Error(body?.error ?? `HTTP ${res.status}`)
    }
    const product = (await res.json()) as Product
    setProducts((current) => current && [product, ...current])
  }, [])

  return { products, error, saveError, retry, adjustStock, addProduct }
}
