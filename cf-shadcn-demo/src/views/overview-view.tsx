import { Banknote, Boxes, Package, TriangleAlert } from 'lucide-react'
import { EmptyState } from '@/components/common/empty-state'
import { Panel } from '@/components/common/panel'
import { BarList, BarListItem } from '@/components/overview/bar-list'
import { LowStockItem, LowStockList } from '@/components/overview/low-stock-list'
import { StatCard, StatGrid } from '@/components/overview/stat-card'
import { StockBadge } from '@/components/products/stock-badge'
import { Button } from '@/components/ui/button'
import { formatMoney, formatNumber, stockStatus, totalsByCategory } from '@/lib/stock'
import type { Product } from '../../shared/inventory.ts'

export function OverviewView({
  products,
  onAdjust,
}: {
  products: Product[]
  onAdjust: (id: string, delta: number) => void
}) {
  const categories = totalsByCategory(products)
  const maxUnits = Math.max(0, ...categories.map((c) => c.units))
  const units = products.reduce((sum, p) => sum + p.stock, 0)
  const value = products.reduce((sum, p) => sum + p.stock * p.price, 0)
  const lowStock = products.filter((p) => stockStatus(p) !== 'ok')

  return (
    <>
      <StatGrid>
        <StatCard label="Наименований" icon={<Package />}>
          {formatNumber(products.length)}
        </StatCard>
        <StatCard label="Единиц на складе" icon={<Boxes />}>
          {formatNumber(units)}
        </StatCard>
        <StatCard label="Стоимость запасов" icon={<Banknote />}>
          {formatMoney(value)}
        </StatCard>
        <StatCard label="Требуют пополнения" icon={<TriangleAlert />}>
          {formatNumber(lowStock.length)}
        </StatCard>
      </StatGrid>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Panel title="Остатки по категориям" description="Количество единиц на складе">
          <BarList>
            {categories.map((c) => (
              <BarListItem
                key={c.category}
                label={c.category}
                value={c.units}
                max={maxUnits}
                formattedValue={formatNumber(c.units)}
              >
                {c.items} наим. · {formatMoney(c.value)}
              </BarListItem>
            ))}
          </BarList>
        </Panel>

        <Panel title="Пора пополнить" description="Остаток ниже минимального">
          {lowStock.length === 0 ? (
            <EmptyState>Все остатки в норме</EmptyState>
          ) : (
            <LowStockList>
              {lowStock.map((p) => (
                <LowStockItem
                  key={p.id}
                  name={p.name}
                  details={`${p.sku} · остаток ${p.stock} из мин. ${p.minStock}`}
                >
                  <StockBadge status={stockStatus(p)} />
                  <Button size="sm" variant="outline" onClick={() => onAdjust(p.id, 10)}>
                    +10
                  </Button>
                </LowStockItem>
              ))}
            </LowStockList>
          )}
        </Panel>
      </div>
    </>
  )
}
