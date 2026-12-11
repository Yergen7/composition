import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'

export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
}

export function StatCard({
  label,
  icon,
  children,
}: {
  label: string
  icon: ReactNode
  /** The value */
  children: ReactNode
}) {
  return (
    <Card size="sm">
      <CardHeader>
        <div className="flex items-center justify-between gap-2 text-muted-foreground [&_svg]:size-4">
          <span>{label}</span>
          {icon}
        </div>
      </CardHeader>
      <CardContent className="text-2xl font-semibold">{children}</CardContent>
    </Card>
  )
}
