import { useState } from 'react'
import { EmptyState } from '@/components/common/empty-state'
import { Panel } from '@/components/common/panel'
import { ProductRow, ProductTable } from '@/components/products/product-table'
import { StockStepper } from '@/components/products/stock-stepper'
import { FilterButton, FilterGroup, SearchField, Toolbar } from '@/components/products/toolbar'
import type { Product } from '../../shared/inventory.ts'

const ALL = 'Все'

export function ProductsView({
  products,
  onAdjust,
}: {
  products: Product[]
  onAdjust: (id: string, delta: number) => void
}) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(ALL)

  const categories = [ALL, ...new Set(products.map((p) => p.category))]
  const needle = query.trim().toLowerCase()
  const visible = products.filter(
    (p) =>
      (category === ALL || p.category === category) &&
      `${p.name} ${p.sku}`.toLowerCase().includes(needle),
  )

  return (
    <>
      <Toolbar>
        <SearchField value={query} onChange={setQuery} />
        <FilterGroup label="Категория">
          {categories.map((c) => (
            <FilterButton key={c} active={c === category} onSelect={() => setCategory(c)}>
              {c}
            </FilterButton>
          ))}
        </FilterGroup>
      </Toolbar>

      <Panel title="Товары" description={`Показано: ${visible.length} из ${products.length}`}>
        {visible.length === 0 ? (
          <EmptyState>Ничего не найдено</EmptyState>
        ) : (
          <ProductTable>
            {visible.map((p) => (
              <ProductRow key={p.id} product={p}>
                <StockStepper
                  name={p.name}
                  canDecrease={p.stock > 0}
                  onChange={(delta) => onAdjust(p.id, delta)}
                >
                  {p.stock}
                </StockStepper>
              </ProductRow>
            ))}
          </ProductTable>
        )}
      </Panel>
    </>
  )
}
