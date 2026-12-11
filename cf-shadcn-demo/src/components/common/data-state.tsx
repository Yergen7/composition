import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { EmptyState } from './empty-state'

/** Renders loading and error states; calls `children` only once data exists. */
export function DataState<T>({
  data,
  error,
  onRetry,
  children,
}: {
  data: T | null
  error: string | null
  onRetry: () => void
  children: (data: T) => ReactNode
}) {
  if (error) {
    return (
      <EmptyState>
        <p className="text-destructive">Не удалось загрузить склад: {error}</p>
        <Button variant="outline" onClick={onRetry}>
          Повторить
        </Button>
      </EmptyState>
    )
  }
  if (data === null) return <EmptyState>Загрузка…</EmptyState>
  return children(data)
}
