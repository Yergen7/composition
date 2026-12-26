import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

// Карточка «До» или «После»: на неё нажимают, чтобы выбрать, какая версия сохранится.
export function SideButton({
  label,
  caption,
  url,
  selected,
  disabled,
  onSelect,
  children,
}: {
  label: string
  caption: string
  url: string | null
  selected: boolean
  disabled?: boolean
  onSelect: () => void
  children?: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'flex w-40 flex-col gap-1 rounded-md border p-1.5 text-left text-xs disabled:opacity-60',
        selected && 'border-primary ring-2 ring-primary/40',
      )}
    >
      {url ? (
        <img src={url} alt={label} className="aspect-square w-full rounded bg-muted object-contain" />
      ) : (
        <span className="flex aspect-square w-full items-center justify-center rounded bg-muted text-center text-muted-foreground">
          {children}
        </span>
      )}
      <span className="font-medium">{label}</span>
      <span className="text-muted-foreground">{selected ? 'Сохранится эта' : caption}</span>
    </button>
  )
}
