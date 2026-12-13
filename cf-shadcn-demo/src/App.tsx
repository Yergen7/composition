import { LayoutDashboard, Package } from 'lucide-react'
import { useState } from 'react'
import { DataState } from '@/components/common/data-state'
import { EmptyState } from '@/components/common/empty-state'
import { Panel } from '@/components/common/panel'
import {
  DashboardLayout,
  PageContent,
  PageHeader,
  Sidebar,
  SidebarItem,
} from '@/components/layout/dashboard-layout'
import { ProductRow } from '@/components/ProductRow'
import { Input } from '@/components/ui/input'
import { useInventory } from '@/hooks/use-inventory'
import { OverviewView } from '@/views/overview-view'

const views = {
  overview: { title: 'Обзор склада', label: 'Обзор', Icon: LayoutDashboard },
  products: { title: 'Товары на складе', label: 'Товары', Icon: Package },
}
type ViewId = keyof typeof views

function App() {
  const [view, setView] = useState<ViewId>('overview')
  const { products, error, retry, adjustStock } = useInventory()
  const [search, setSearch] = useState('')

  // Оставляем товары, в названии которых есть введённый текст (регистр не важен).
  const found = (products ?? []).filter((product) =>
    product.name.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <DashboardLayout>
      <Sidebar title="Склад магазина компьютерной техники">
        {(Object.keys(views) as ViewId[]).map((id) => {
          const { label, Icon } = views[id]
          return (
            <SidebarItem key={id} active={id === view} onSelect={() => setView(id)}>
              <Icon />
              {label}
            </SidebarItem>
          )
        })}
      </Sidebar>

      <PageContent>
        <PageHeader
          title={views[view].title}
          description="Демо: изменения остатков не сохраняются и сбрасываются при перезагрузке"
        />
        <DataState data={products} error={error} onRetry={retry}>
          {(items) =>
            view === 'overview' ? (
              <OverviewView products={items} onAdjust={adjustStock} />
            ) : (
              <Panel title="Товары" description={`Показано: ${found.length} из ${items.length}`}>
                <Input
                  type="search"
                  aria-label="Поиск по названию"
                  placeholder="Введите название техники"
                  className="mb-3 max-w-sm"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
                {found.length === 0 ? (
                  <EmptyState>Ничего не найдено</EmptyState>
                ) : (
                  <ul className="flex flex-col divide-y">
                    {found.map((product) => (
                      <ProductRow key={product.id} product={product} onAdjust={adjustStock} />
                    ))}
                  </ul>
                )}
              </Panel>
            )
          }
        </DataState>
      </PageContent>
    </DashboardLayout>
  )
}

export default App
