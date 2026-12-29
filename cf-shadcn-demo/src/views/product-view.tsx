import { useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { DataState } from '@/components/common/data-state'
import { EmptyState } from '@/components/common/empty-state'
import { ImageCreditLine } from '@/components/products/image-credit'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { useProduct } from '@/hooks/useProduct'
import { formatMoney } from '@/lib/stock'
import { imageUrl, type Product } from '../../shared/inventory.ts'

// Страница одного товара (/product/:id): картинка, описание и данные склада.
export function ProductView({ onRetry }: { onRetry: () => void }) {
  const { id } = useParams()
  const { product, nextId, loading, error } = useProduct(id)

  return (
    <>
      <nav aria-label="Навигация по товарам" className="flex flex-wrap justify-between gap-4 text-sm">
        <Link to="/" className="underline">
          ← Все товары
        </Link>
        {nextId && (
          <Link to={`/product/${nextId}`} className="underline">
            Следующий товар →
          </Link>
        )}
      </nav>
      <DataState data={loading ? null : { product }} error={error} onRetry={onRetry}>
        {(found) => (found.product ? <ProductCard product={found.product} /> : <EmptyState>Товар не найден</EmptyState>)}
      </DataState>
    </>
  )
}

function ProductCard({ product }: { product: Product }) {
  const { id, name } = product

  // Карточка остаётся на экране при переходе «Следующий товар →», меняется только id, поэтому следим за ним.
  useEffect(() => {
    document.title = name
  }, [id])

  const details = [
    ['Марка', product.brand],
    ['Код модели', product.model],
    ['Цвет', product.color],
    ['Артикул', product.sku],
    ['Место на складе', product.location === '—' ? '' : product.location],
  ].filter(([, value]) => value)

  return (
    <Card>
      <CardContent className="flex flex-col gap-6 lg:flex-row">
        <div className="flex w-full max-w-80 shrink-0 flex-col gap-2 self-center lg:self-start">
          <img
            src={imageUrl(product)}
            alt={product.name}
            width={320}
            height={320}
            className="aspect-square h-auto w-full rounded-lg bg-muted object-contain"
          />
          {product.imageCredit && <ImageCreditLine credit={product.imageCredit} />}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div>
            <p className="text-sm text-muted-foreground">{product.category}</p>
            <h1 className="font-heading text-2xl font-semibold wrap-break-word">{product.name}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-3xl font-semibold tabular-nums">{formatMoney(product.price)}</span>
            <span className="text-muted-foreground">
              {product.stock > 0 ? `В наличии: ${product.stock} шт.` : 'Нет в наличии'}
            </span>
            {product.stock < product.minStock && <Badge variant="destructive">мало</Badge>}
          </div>
          <section>
            <h2 className="mb-1 font-medium">Описание</h2>
            <p className="max-w-prose whitespace-pre-line text-muted-foreground">
              {product.description || 'Описание пока не добавлено.'}
            </p>
          </section>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            {details.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </CardContent>
    </Card>
  )
}
