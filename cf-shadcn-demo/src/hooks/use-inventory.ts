import { useCallback, useEffect, useRef, useState } from 'react'
import type { FieldErrors, ImageCredit, InventoryResponse, Product, ProductFields } from '../../shared/inventory.ts'
import { requestStock, useStock, type Clicks, type Stock } from './use-stock.ts'

// Ошибка от сервера: общий текст и подсказки для отдельных полей.
export class ApiError extends Error {
  fields: FieldErrors
  constructor(message: string, fields: FieldErrors = {}) {
    super(message)
    this.fields = fields
  }
}

export async function apiError(res: Response) {
  const body = (await res.json().catch(() => null)) as { error?: string; errors?: FieldErrors } | null
  const fields = body?.errors ?? {}
  return new ApiError(body?.error ?? Object.values(fields)[0] ?? `HTTP ${res.status}`, fields)
}

async function loadProducts(signal?: AbortSignal) {
  const res = await fetch('/api/inventory', { signal })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return ((await res.json()) as InventoryResponse).products
}

export function useInventory() {
  const [products, setProducts] = useState<Product[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  // Очередь изменений остатка и счётчики нажатий.
  const queue = useRef<Promise<void>>(Promise.resolve())
  const clicks = useRef<Clicks>({ pending: 0, total: 0 })
  // Перечитывание списка: идёт ли сейчас и нужно ли повторить.
  const reload = useRef({ running: false, again: false })

  useEffect(() => {
    const controller = new AbortController()
    loadProducts(controller.signal)
      .then(setProducts)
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

  // Перечитывает список товаров. Запросы не накладываются: пока идёт один, следующий только отмечается.
  const refresh = useCallback(async () => {
    reload.current.again = true
    if (reload.current.running) return
    reload.current.running = true
    while (reload.current.again) {
      reload.current.again = false
      await queue.current // сначала сохраняются свои нажатия
      const before = clicks.current.total
      const fresh = await loadProducts().catch(() => null)
      if (!fresh) break // нет связи — перечитаем в следующий раз
      // Пока ждали ответ, нажали «−» или «+»: ответ мог устареть, спрашиваем ещё раз.
      if (clicks.current.total !== before) reload.current.again = true
      else setProducts(fresh)
    }
    reload.current.running = false
  }, [])

  // Изменения, сделанные на других устройствах, приходят по WebSocket.
  useStock(clicks, applyStock, refresh)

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
    clicks.current.total += 1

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

  // Создаёт товар (id = null) или меняет существующий. image — выбранная в редакторе картинка.
  const saveProduct = useCallback(
    async (id: string | null, fields: Partial<ProductFields>, image: Blob | null, credit: ImageCredit | null = null) => {
      const form = new FormData()
      // Автор и лицензия сохраняются вместе с картинкой; у своей и нарисованной их нет (credit = null).
      form.append('data', JSON.stringify(image ? { ...fields, credit } : fields))
      if (image) form.append('image', image, 'image')
      const res = await fetch(id ? `/api/products/${id}` : '/api/products', {
        method: id ? 'PATCH' : 'POST',
        body: form,
      })
      if (!res.ok) throw await apiError(res)
      const saved = (await res.json()) as Product
      setProducts(
        (current) =>
          current &&
          (id ? current.map((p) => (p.id === id ? saved : p)) : [saved, ...current.filter((p) => p.id !== saved.id)]),
      )
      void refresh()
    },
    [refresh],
  )

  const removeProduct = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/products/${id}`, { method: 'DELETE' })
      // 404 — товар уже удалили с другого устройства: результат тот же.
      if (!res.ok && res.status !== 404) throw await apiError(res)
      setProducts((current) => current?.filter((p) => p.id !== id) ?? null)
      void refresh()
    },
    [refresh],
  )

  return { products, error, saveError, retry, adjustStock, saveProduct, removeProduct }
}
