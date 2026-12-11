import { CircleCheck, CircleX, TriangleAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { StockStatus } from '@/lib/stock'

// Icon + label, so the status never depends on color alone.
const statuses = {
  ok: { label: 'В наличии', Icon: CircleCheck, color: 'text-status-good' },
  low: { label: 'Мало', Icon: TriangleAlert, color: 'text-status-warning' },
  out: { label: 'Нет в наличии', Icon: CircleX, color: 'text-status-critical' },
}

export function StockBadge({ status }: { status: StockStatus }) {
  const { label, Icon, color } = statuses[status]
  return (
    <Badge variant="outline">
      <Icon className={color} />
      {label}
    </Badge>
  )
}
