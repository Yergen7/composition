import type { ReactNode } from 'react'

export function LowStockList({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col divide-y">{children}</ul>
}

/** `children` holds the status badge and actions for the row. */
export function LowStockItem({
  name,
  details,
  children,
}: {
  name: string
  details: string
  children: ReactNode
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{name}</p>
        <p className="text-muted-foreground">{details}</p>
      </div>
      <div className="flex items-center gap-2">{children}</div>
    </li>
  )
}
