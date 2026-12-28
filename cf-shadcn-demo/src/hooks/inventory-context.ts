import { createContext } from 'react'
import type { Product } from '../../shared/inventory.ts'

// Склад, который App загружает один раз через useInventory(). Через контекст его читают и страницы, и хуки вроде useProduct.
export type InventoryState = {
  /** null, пока склад не загрузился */
  products: Product[] | null
  error: string | null
}

export const InventoryContext = createContext<InventoryState | null>(null)
