import type { ReactNode } from 'react'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatMoney, stockStatus } from '@/lib/stock'
import type { Product } from '../../../shared/inventory.ts'
import { StockBadge } from './stock-badge'

export function ProductTable({ children }: { children: ReactNode }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Артикул</TableHead>
          <TableHead>Товар</TableHead>
          <TableHead>Категория</TableHead>
          <TableHead>Ячейка</TableHead>
          <TableHead className="text-right">Цена</TableHead>
          <TableHead>Статус</TableHead>
          <TableHead className="text-center">Остаток</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  )
}

/** `children` is the stock cell (for example a StockStepper). */
export function ProductRow({ product, children }: { product: Product; children: ReactNode }) {
  return (
    <TableRow>
      <TableCell className="text-muted-foreground">{product.sku}</TableCell>
      <TableCell className="font-medium">{product.name}</TableCell>
      <TableCell>{product.category}</TableCell>
      <TableCell>{product.location}</TableCell>
      <TableCell className="text-right tabular-nums">{formatMoney(product.price)}</TableCell>
      <TableCell>
        <StockBadge status={stockStatus(product)} />
      </TableCell>
      <TableCell className="text-center">{children}</TableCell>
    </TableRow>
  )
}
