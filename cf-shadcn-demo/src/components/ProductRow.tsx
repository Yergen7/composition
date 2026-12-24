import { Minus, Plus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Product } from '../../shared/inventory.ts'

export function ProductRow({
  product,
  onAdjust,
}: {
  product: Product
  onAdjust: (id: string, delta: number) => void
}) {
  function changeStock(delta: number) {
    onAdjust(product.id, delta)
    console.log(product.name, Math.max(0, product.stock + delta))
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
      {/* Картинка лежит в KV, Worker отдаёт её по id товара. */}
      <img
        // v=2: браузеры хранят картинки сутки, новый адрес заставляет взять свежие.
        src={`/api/images/${product.id}?v=2`}
        alt=""
        width={64}
        height={64}
        loading="lazy"
        className="size-16 shrink-0 rounded-md bg-muted object-cover"
      />
      <div className="min-w-0 flex-1 basis-40">
        <p className="font-medium">{product.name}</p>
        <p className="text-muted-foreground">
          {product.category}
          {product.color && ` · ${product.color}`}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {product.stock < product.minStock && <Badge variant="destructive">мало</Badge>}
        <span className="w-10 text-right tabular-nums">{product.stock}</span>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={`Списать 1: ${product.name}`}
          disabled={product.stock === 0}
          onClick={() => changeStock(-1)}
        >
          <Minus />
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={`Принять 1: ${product.name}`}
          onClick={() => changeStock(1)}
        >
          <Plus />
        </Button>
      </div>
    </li>
  )
}
