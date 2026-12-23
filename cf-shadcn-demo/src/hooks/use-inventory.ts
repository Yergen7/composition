import { useCallback, useEffect, useRef, useState } from 'react'
import type { InventoryResponse, NewProduct, Product } from '../../shared/inventory.ts'
import { requestStock, useStock, type Clicks, type Stock } from './use-stock.ts'

export function useInventory() {
  const [products, setProducts] = useState<Product[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  // Очередь изменений и счётчик несохранённых нажатий.
  const queue = useRef<Promise<void>>(Promise.resolve())
  const clicks = useRef<Clicks>({ pending: 0 })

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

  // Ставим на экран остатки из базы.
  const applyStock = useCallback((stock: Stock) => {
    setProducts((current) => current?.map((p) => ({ ...p, stock: stock[p.id] ?? p.stock })) ?? null)
  }, [])

  // Изменения, сделанные на других устройствах, приходят по WebSocket.
  useStock(clicks, applyStock)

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
    clicks.current.pending += 1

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
      clicks.current.pending -= 1
      // Ответ базы применяем, только когда все нажатия отправлены.
      if (clicks.current.pending === 0 && stock) applyStock(stock)
    })
  }, [applyStock])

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
