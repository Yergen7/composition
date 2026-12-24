# Склад магазина — dashboard

Демо-дашборд склада: **Vite + React + TypeScript + Tailwind v4 + shadcn/ui + Cloudflare Vite plugin**.

- **Обзор:** сводные показатели, остатки по категориям, список товаров, которые пора пополнить.
- **Товары:** поиск по названию, фильтр по категориям и список через `ProductRow` с кнопками − и +. Остатки лежат в общем state
  (`useInventory()` в `App`), поэтому «Обзор» сразу видит изменения.

137 товаров взяты из прайса комплектующих (сначала 40% наименований из каждой категории, потом из каждой убрали по
одному), названия и цены оттуда же;
количество (1–5), минимальный остаток и ячейки придуманы. Товары приходят из Worker'а (`GET /api/inventory`). Остатки и товары,
добавленные через форму «Новый товар», хранятся в общей базе Cloudflare D1, поэтому одинаковы на всех устройствах.
Хук `useStock` получает свежие остатки по WebSocket (Durable Object `StockRoom`), поэтому
чужие нажатия появляются сами; товары, добавленные на другом устройстве, видны после обновления страницы.

Картинки товаров хранятся в Cloudflare KV, их создаёт нейросеть Workers AI (`flux-1-schnell`) по названию и цвету.
Это не фотографии самих товаров, в деталях они могут ошибаться. Бесплатных нейронов (10 000 в день на весь аккаунт)
хватает примерно на 140 картинок. Если нейросеть недоступна, у нового товара показывается нарисованный значок.

Выбранная категория сохраняется в `localStorage` этого браузера (ключ `warehouse-category`). Испорченная запись не ломает
страницу: берётся категория «Все».

## Почему остаток сбрасывался и кто теперь его хранит

Сначала я хранил остаток внутри `ProductRow`: когда строка исчезала с экрана (я уходил на «Обзор» или фильтр её скрывал),
React удалял её state, и новая строка снова брала начальное значение. Теперь остаток хранит `App` через `useInventory()`,
а `ProductRow` только показывает число и просит изменить его через `onAdjust`.

## Когда срабатывает useEffect и зачем список в скобках

`useEffect` срабатывает после первой отрисовки, а потом только после тех отрисовок, где изменилось что-то из списка в скобках.
Список говорит React, за чем следить: с `[total]` заголовок вкладки меняется вместе с остатками, а когда я поставил `[]`,
эффект отработал только при открытии страницы и заголовок так и остался «Всего товаров: 0».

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
         ├─ Panel «Новый товар»       раздел «Товары»  {children}
         │  └─ NewProductForm         поля формы в своём state
         │     └─ Field × 5           {children}: поле ввода с подписью
         └─ Panel «Товары»            {children}
            ├─ Input                  поиск по названию; состояние search в App
            ├─ FilterGroup            {children}; состояние category в App
            │  └─ FilterButton × N    {children}: название категории или «Все»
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
worker/index.ts          Cloudflare Worker: /api/inventory, /api/stock, /api/products
worker/stock.ts          чтение и изменение общих остатков в D1
worker/stock-room.ts     Durable Object: держит WebSocket-соединения и рассылает остатки
worker/new-products.ts   добавление товаров в D1
worker/products.ts       товары из прайса
worker/images.ts         отдаёт картинки из KV
worker/ai-image.ts       создаёт картинку нейросетью Workers AI
shared/product-image.ts  распознаёт вид товара и рисует запасной SVG-значок
scripts/generate-ai-images.ts  создаёт картинки всех товаров нейросетью и кладёт в KV
migrations/              SQL-миграции базы D1
cloudflare.config.ts     конфиг Worker'а для @cloudflare/vite-plugin (v2)
src/
  App.tsx
  views/                 раздел «Обзор» и неподключённая таблица товаров
  components/
    ProductRow.tsx       строка товара с кнопками − и +
    layout/              каркас страницы
    common/              Panel, DataState, EmptyState
    overview/            StatCard, BarList, LowStockList
    products/            форма «Новый товар», фильтры, статус, изменение остатка
    ui/                  компоненты shadcn/ui
  hooks/use-inventory.ts загрузка, изменение остатков и добавление товаров
  hooks/use-stock.ts     остатки по WebSocket; без связи — опрос раз в 5 секунд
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

## Общая база D1

База `cf-shadcn-demo-db` подключена к Worker'у под именем `DB`. Таблицы: `stock (product_id, qty)` и `products` (товары из формы).

- `GET /api/inventory` — все товары с текущими остатками;
- `GET /api/images/:id` — картинка товара из KV (привязка `IMAGES`);
- `GET /api/stock` — остатки в виде `{ "id товара": число }`;
- `GET /api/ws` — WebSocket: после каждого изменения присылает остатки в том же виде;
- `POST /api/stock` с телом `{ "id": "6", "delta": 5 }` (`delta` — любое целое число) меняет остаток прямо в SQL, не ниже нуля,
  и возвращает все остатки;
- `POST /api/products` с телом `{ "name", "category", "stock", "minStock", "price", "color" }` добавляет товар.

Ограничения доступа пока нет: менять данные может любой, кто знает адрес.

Применить миграции к локальной базе (без `--local` — к базе в Cloudflare):

```sh
npx cf d1 migrations apply 4fea45bc-45f8-45c8-99b8-93a3f7b02d5a --local
```

Создать картинки всех товаров и положить в локальное KV (без `--local` — в KV в Cloudflare). Готовые файлы остаются в
`.cloudflare/ai-images`; чтобы переделать картинку, удалите её файл:

```sh
node scripts/generate-ai-images.ts --local
```
