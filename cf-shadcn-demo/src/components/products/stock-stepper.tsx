import { Minus, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

/** `children` is the current quantity, shown between the buttons. */
export function StockStepper({
  name,
  canDecrease,
  onChange,
  children,
}: {
  name: string
  canDecrease: boolean
  onChange: (delta: number) => void
  children: ReactNode
}) {
  return (
    <div className="inline-flex items-center gap-2">
      <Button
        variant="outline"
        size="icon-sm"
        aria-label={`Списать 1: ${name}`}
        disabled={!canDecrease}
        onClick={() => onChange(-1)}
      >
        <Minus />
      </Button>
      <span className="w-10 text-center tabular-nums">{children}</span>
      <Button
        variant="outline"
        size="icon-sm"
        aria-label={`Принять 1: ${name}`}
        onClick={() => onChange(1)}
      >
        <Plus />
      </Button>
    </div>
  )
}
