import type { Product } from '../../shared/inventory.ts'

export type StockStatus = 'ok' | 'low' | 'out'

export function stockStatus({ stock, minStock }: Product): StockStatus {
  if (stock === 0) return 'out'
  return stock < minStock ? 'low' : 'ok'
}

const money = new Intl.NumberFormat('ru-KZ', {
  style: 'currency',
  currency: 'KZT',
  maximumFractionDigits: 0,
})
const number = new Intl.NumberFormat('ru-RU')

export const formatMoney = (value: number) => money.format(value)
export const formatNumber = (value: number) => number.format(value)

export function totalsByCategory(products: Product[]) {
  const totals = new Map<string, { units: number; value: number; items: number }>()
  for (const p of products) {
    const t = totals.get(p.category) ?? { units: 0, value: 0, items: 0 }
    totals.set(p.category, {
      units: t.units + p.stock,
      value: t.value + p.stock * p.price,
      items: t.items + 1,
    })
  }
  return [...totals]
    .map(([category, t]) => ({ category, ...t }))
    .sort((a, b) => b.units - a.units)
}
