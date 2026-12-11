import { useCallback, useEffect, useState } from 'react'
import type { InventoryResponse, Product } from '../../shared/inventory.ts'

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
