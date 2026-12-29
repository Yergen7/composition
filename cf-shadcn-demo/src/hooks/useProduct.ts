import { useContext } from 'react'
import type { Product } from '../../shared/inventory.ts'
import { InventoryContext } from './inventory-context.ts'

// Товар по id для страницы /product/:id.
// product — null, пока склад грузится, при ошибке и когда такого товара нет (тогда loading и error пустые).
// nextId — id следующего товара в общем списке склада; null, если этот товар последний или не найден.
// Данные те же, что видит список, поэтому остаток на странице меняется сам, когда его изменили на другом устройстве.
export function useProduct(id: string | undefined): {
  product: Product | null
  nextId: string | null
  loading: boolean
  error: string | null
} {
  const inventory = useContext(InventoryContext)
  if (!inventory) throw new Error('useProduct нужно вызывать внутри <InventoryContext>')

  const { products, error } = inventory
  const index = products?.findIndex((item) => item.id === id) ?? -1
  return {
    product: products?.[index] ?? null,
    nextId: index === -1 ? null : (products?.[index + 1]?.id ?? null),
    loading: products === null && error === null,
    error,
  }
}
