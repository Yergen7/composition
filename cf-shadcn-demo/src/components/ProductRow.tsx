import { Minus, Pencil, Plus } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatMoney } from '@/lib/stock'
import { imageUrl, type Product } from '../../shared/inventory.ts'

export function ProductRow({
  product,
  onAdjust,
  onEdit,
}: {
  product: Product
  onAdjust: (id: string, delta: number) => void
  onEdit: (product: Product) => void
}) {
  function changeStock(delta: number) {
    onAdjust(product.id, delta)
    console.log(product.name, Math.max(0, product.stock + delta))
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
      {/* Картинка лежит в KV. У новой картинки новый адрес, поэтому она обновляется сразу. */}
      <img
        src={imageUrl(product)}
        alt=""
        width={64}
        height={64}
        loading="lazy"
        className="size-16 shrink-0 rounded-md bg-muted object-cover"
      />
      <div className="min-w-0 flex-1 basis-40">
        <p className="font-medium">
          <Link to={`/product/${product.id}`} className="hover:underline">
            {product.name}
          </Link>
        </p>
        <p className="text-muted-foreground">
          {product.category}
          {product.color && ` · ${product.color}`}
          {` · ${formatMoney(product.price)}`}
        </p>
        {product.description && <p className="line-clamp-2 text-sm text-muted-foreground">{product.description}</p>}
      </div>
      <div className="ml-auto flex items-center gap-2">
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
        <Button variant="ghost" size="icon-sm" aria-label={`Изменить: ${product.name}`} onClick={() => onEdit(product)}>
          <Pencil />
        </Button>
      </div>
    </li>
  )
}
