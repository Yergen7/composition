import { useCallback, useEffect, useState } from 'react'
import type { InventoryResponse, Product } from '../../shared/inventory.ts'

const STORAGE_KEY = 'warehouse-stock'

// Читаем из localStorage сохранённые остатки: { id товара: остаток }.
// Если там пусто или записано что-то непонятное — возвращаем пустой объект.
function readSavedStock(): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    // Нужен именно объект: null, число, строку и список не принимаем.
    const isObject = typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
    return isObject ? (parsed as Record<string, number>) : {}
  } catch {
    return {}
  }
}

export function useInventory() {
  const [products, setProducts] = useState<Product[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/inventory', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = (await res.json()) as InventoryResponse
        // Остаток берём из localStorage; если для товара там пусто — стартовый остаток (startStock) с сервера.
        const saved = readSavedStock()
        setProducts(
          data.products.map((p) => {
            const startStock = p.stock
            const savedStock = saved[p.id]
            return { ...p, stock: Number.isInteger(savedStock) && savedStock >= 0 ? savedStock : startStock }
          }),
        )
      })
      .catch((e: unknown) => {
        if (controller.signal.aborted) return
        setError(e instanceof Error ? e.message : 'Unknown error')
      })
    return () => controller.abort()
  }, [attempt])

  // Каждый раз, когда остатки изменились (и сразу после загрузки), пишем их в localStorage.
  useEffect(() => {
    if (products === null) return // ещё не загрузились — сохранять нечего
    console.log('сохраняю остатки')
    const stock = Object.fromEntries(products.map((p) => [p.id, p.stock]))
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stock))
    } catch {
      // localStorage недоступен или переполнен — остатки просто не сохранятся
    }
  }, [products])

  const retry = useCallback(() => {
    setError(null)
    setAttempt((n) => n + 1)
  }, [])

  // Client-side only: changes are lost on reload.
  const adjustStock = useCallback((id: string, delta: number) => {
    setProducts(
      (current) =>
        current?.map((p) =>
          p.id === id ? { ...p, stock: Math.max(0, p.stock + delta) } : p,
        ) ?? null,
    )
  }, [])

  return { products, error, retry, adjustStock }
}
