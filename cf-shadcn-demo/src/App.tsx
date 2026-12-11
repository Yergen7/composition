import { LayoutDashboard, Package } from 'lucide-react'
import { useState } from 'react'
import { DataState } from '@/components/common/data-state'
import {
  DashboardLayout,
  PageContent,
  PageHeader,
  Sidebar,
  SidebarItem,
} from '@/components/layout/dashboard-layout'
import { useInventory } from '@/hooks/use-inventory'
import { OverviewView } from '@/views/overview-view'
import { ProductsView } from '@/views/products-view'

const views = {
  overview: { title: 'Обзор склада', label: 'Обзор', Icon: LayoutDashboard },
  products: { title: 'Товары на складе', label: 'Товары', Icon: Package },
}
type ViewId = keyof typeof views

function App() {
  const [view, setView] = useState<ViewId>('overview')
  const { products, error, retry, adjustStock } = useInventory()

  return (
    <DashboardLayout>
      <Sidebar title="Склад магазина">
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
              <ProductsView products={items} onAdjust={adjustStock} />
            )
          }
        </DataState>
      </PageContent>
    </DashboardLayout>
  )
}

export default App
