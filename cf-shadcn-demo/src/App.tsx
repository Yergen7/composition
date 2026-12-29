import { LayoutDashboard, Package, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router'
import { AskWarehouse } from '@/components/assistant/ask-warehouse'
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
import { ProductEditor } from '@/components/products/product-editor'
import { FilterButton, FilterGroup } from '@/components/products/toolbar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAssistant } from '@/hooks/use-assistant'
import { InventoryContext } from '@/hooks/inventory-context'
import { useInventory } from '@/hooks/use-inventory'
import { NotFoundView } from '@/views/not-found-view'
import { OverviewView } from '@/views/overview-view'
import { ProductView } from '@/views/product-view'
import type { Product } from '../shared/inventory.ts'

const views = {
  overview: { title: 'Обзор склада', label: 'Обзор', Icon: LayoutDashboard },
  products: { title: 'Товары на складе', label: 'Товары', Icon: Package },
}
type ViewId = keyof typeof views

const ALL = 'Все'
const CATEGORY_KEY = 'warehouse-category'

// Читаем сохранённую категорию. Если там пусто или localStorage недоступен — «Все».
function readSavedCategory(): string {
  try {
    return localStorage.getItem(CATEGORY_KEY) ?? ALL
  } catch {
    return ALL
  }
}

function App() {
  // Если сайт открыли сразу на странице товара, раздел — «Товары»: туда и вернёт «← Все товары».
  const [view, setView] = useState<ViewId>(() => (location.pathname.startsWith('/product/') ? 'products' : 'overview'))
  const { products, error, saveError, retry, adjustStock, saveProduct, removeProduct } = useInventory()
  // Что открыто в редакторе: товар, 'new' — новый, null — редактор закрыт.
  const [editing, setEditing] = useState<Product | 'new' | null>(null)
  const [search, setSearch] = useState('')
  const assistant = useAssistant()
  const [category, setCategory] = useState(readSavedCategory)

  // Каждый раз, когда выбрали другую категорию, запоминаем её.
  useEffect(() => {
    try {
      localStorage.setItem(CATEGORY_KEY, category)
    } catch {
      // localStorage недоступен — категория просто не запомнится
    }
  }, [category])

  // Все категории из товаров, без повторов.
  const categories = [ALL, ...new Set((products ?? []).map((product) => product.category))]

  // Если в localStorage записано название, которого нет среди категорий, показываем «Все».
  const selected = categories.includes(category) ? category : ALL

  // Товар остаётся, если подходит категория, а текст поиска есть в названии или артикуле (регистр не важен).
  const query = search.trim().toLowerCase()
  const found = (products ?? []).filter(
    (product) =>
      (selected === ALL || product.category === selected) &&
      (product.name.toLowerCase().includes(query) || product.sku.toLowerCase().includes(query)),
  )

  // Сколько товаров с остатком меньше минимума (по всему складу, без учёта фильтров).
  const lowCount = (products ?? []).filter((product) => product.stock < product.minStock).length

  // Сколько всего единиц на складе: сумма остатков (пока список не загрузился — 0).
  const total = (products ?? []).reduce((sum, product) => sum + product.stock, 0)

  // Эффект: после отрисовки пишем число в заголовок вкладки браузера.
  // Остаток меняется кнопками − и +, поэтому total меняется и эффект срабатывает снова.
  // App не исчезает при смене адреса, поэтому следим и за ним: после «← Все товары» заголовок нужно поставить заново.
  // На странице товара заголовок ставит она сама, и изменение остатков не должно его затирать.
  const onList = useLocation().pathname === '/'
  useEffect(() => {
    if (onList) document.title = `Всего товаров: ${total}`
  }, [total, onList])

  const navigate = useNavigate()
  // Меню общее для склада и страницы товара; из страницы товара пункт меню возвращает на склад.
  const openView = (id: ViewId) => {
    setView(id)
    navigate('/')
  }
  const sidebar = (
    <Sidebar title="Склад магазина компьютерной техники">
      {(Object.keys(views) as ViewId[]).map((id) => {
        const { label, Icon } = views[id]
        return (
          <SidebarItem key={id} active={id === view} onSelect={() => openView(id)}>
            <Icon />
            {label}
          </SidebarItem>
        )
      })}
    </Sidebar>
  )

  const warehouse = (
    <DashboardLayout>
      {sidebar}

      <PageContent>
        <PageHeader
          title={views[view].title}
          description="Товары и остатки хранятся в Cloudflare D1, картинки — в KV"
        >
          <Button disabled={!products} onClick={() => setEditing('new')}>
            <Plus />
            Добавить товар
          </Button>
        </PageHeader>
        {saveError && (
          <p role="alert" className="text-sm text-destructive">
            {saveError}
          </p>
        )}
        <AskWarehouse {...assistant} />
        <DataState data={products} error={error} onRetry={retry}>
          {(items) =>
            view === 'overview' ? (
              <OverviewView products={items} onAdjust={adjustStock} />
            ) : (
              <>
                <Panel title="Товары" description={`Показано: ${found.length} из ${items.length}`}>
                  <p className="mb-3 font-medium">Заканчивается: {lowCount}</p>
                  <Input
                    type="search"
                    aria-label="Поиск по названию или артикулу"
                    placeholder="Название или артикул"
                    className="mb-3 max-w-sm"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                  <div className="mb-3">
                    <FilterGroup label="Категория">
                      {categories.map((name) => (
                        <FilterButton
                          key={name}
                          active={name === selected}
                          onSelect={() => setCategory(name)}
                        >
                          {name}
                        </FilterButton>
                      ))}
                    </FilterGroup>
                  </div>
                  {found.length === 0 ? (
                    <EmptyState>Ничего не найдено</EmptyState>
                  ) : (
                    <ul className="flex flex-col divide-y">
                      {found.map((product) => (
                        <ProductRow key={product.id} product={product} onAdjust={adjustStock} onEdit={setEditing} />
                      ))}
                    </ul>
                  )}
                </Panel>
              </>
            )
          }
        </DataState>
        {editing && (
          <ProductEditor
            product={editing === 'new' ? null : editing}
            deleted={editing !== 'new' && !products?.some((p) => p.id === editing.id)}
            categories={categories.slice(1)}
            onSave={saveProduct}
            onDelete={removeProduct}
            onClose={() => setEditing(null)}
          />
        )}
      </PageContent>
    </DashboardLayout>
  )

  // Адреса переключаются внутри App, поэтому после «← Все товары» раздел, поиск и список остаются как были.
  return (
    <InventoryContext value={{ products, error }}>
      <Routes>
        <Route path="/" element={warehouse} />
        <Route
          path="/product/:id"
          element={
            <DashboardLayout>
              {sidebar}
              <PageContent>
                <ProductView onRetry={retry} />
              </PageContent>
            </DashboardLayout>
          }
        />
        <Route path="*" element={<NotFoundView />} />
      </Routes>
    </InventoryContext>
  )
}

export default App
