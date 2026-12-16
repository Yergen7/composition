# Склад магазина — dashboard

Демо-дашборд склада: **Vite + React + TypeScript + Tailwind v4 + shadcn/ui + Cloudflare Vite plugin**.

- **Обзор:** сводные показатели, остатки по категориям, список товаров, которые пора пополнить.
- **Товары:** поиск по названию, фильтр по категориям и список через `ProductRow` с кнопками − и +. Остатки лежат в общем state
  (`useInventory()` в `App`), поэтому «Обзор» сразу видит изменения.

152 товара взяты из прайса комплектующих (40% наименований из каждой категории), названия и цены оттуда же;
количество (1–5), минимальный остаток и ячейки придуманы. Товары приходят из Worker'а (`GET /api/inventory`). Изменения остатков
хранятся только в состоянии React и сбрасываются при перезагрузке страницы.

## Почему остаток сбрасывался и кто теперь его хранит

Сначала я хранил остаток внутри `ProductRow`: когда строка исчезала с экрана (я уходил на «Обзор» или фильтр её скрывал),
React удалял её state, и новая строка снова брала начальное значение. Теперь остаток хранит `App` через `useInventory()`,
а `ProductRow` только показывает число и просит изменить его через `onAdjust`.

## Дерево компонентов

```text
App                                   состояние: активный раздел, useInventory()
└─ DashboardLayout                    {children}
   ├─ Sidebar                         {children}
   │  └─ SidebarItem × 2              {children}: иконка + название
   └─ PageContent                     {children}
      ├─ PageHeader                   {children}: действия (пока не используются)
      └─ DataState                    {children(products)}: рендерится после загрузки
         │                            иначе EmptyState: загрузка / ошибка
         ├─ OverviewView              раздел «Обзор»
         │  ├─ StatGrid               {children}
         │  │  └─ StatCard × 4        {children}: значение
         │  ├─ Panel «Остатки по категориям»       {children}
         │  │  └─ BarList                          {children}
         │  │     └─ BarListItem × N               {children}: подсказка
         │  └─ Panel «Пора пополнить»              {children}
         │     └─ LowStockList | EmptyState        {children}
         │        └─ LowStockItem × N              {children}: статус и кнопка
         │           ├─ StockBadge
         │           └─ Button «+1»
         └─ Panel «Товары»            раздел «Товары»  {children}
            ├─ Input                  поиск по названию; состояние search в App
            ├─ FilterGroup            {children}; состояние category в App
            │  └─ FilterButton × 16   {children}: название категории или «Все»
            └─ ProductRow × N         пропсы product и onAdjust; своего состояния нет | EmptyState
               └─ Badge «мало»        когда остаток меньше минимума
```

`views/products-view.tsx` (таблица с поиском и фильтром) осталась в проекте, но сейчас не подключена.

`{children}` в дереве отмечает компоненты, которые получают содержимое через проп `children`.

## Как используется `children`

| Приём | Где | Зачем |
| --- | --- | --- |
| Контейнер | `DashboardLayout`, `Panel`, `StatGrid` | компонент задаёт оформление и не знает, что внутри |
| Слот в строке | `LowStockItem` | родитель решает, какие действия показать в строке |
| Значение | `StatCard`, `BarListItem` | можно передать текст или любую разметку |
| Функция (render prop) | `DataState` | `children(data)` вызывается только когда данные загружены |

Благодаря этому данные и обработчики (`onAdjust`) передаются из `View` прямо в нужную
кнопку, а промежуточные компоненты не получают лишних пропсов.

## Структура

```text
shared/inventory.ts      типы, общие для Worker и React
worker/index.ts          Cloudflare Worker: GET /api/inventory
worker/products.ts       демо-данные
cloudflare.config.ts     конфиг Worker'а для @cloudflare/vite-plugin (v2)
src/
  App.tsx
  views/                 раздел «Обзор» и неподключённая таблица товаров
  components/
    ProductRow.tsx       строка товара с кнопками − и +
    layout/              каркас страницы
    common/              Panel, DataState, EmptyState
    overview/            StatCard, BarList, LowStockList
    products/            таблица, фильтры, статус, изменение остатка
    ui/                  компоненты shadcn/ui
  hooks/use-inventory.ts загрузка и изменение остатков
  lib/stock.ts           статус остатка, форматирование, итоги по категориям
```

## Запуск

```sh
npm install
npm run dev      # Vite dev server, Worker работает в workerd
npm run build    # клиент и Worker в .cloudflare/output
npm run preview  # проверить сборку в Workers runtime
npm run deploy   # собрать и задеплоить на Cloudflare
```

Перед первым деплоем войдите в Cloudflare: `npx cf auth login`.
