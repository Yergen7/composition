import type { ReactNode } from 'react'

export function BarList({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col gap-3">{children}</ul>
}

/** One horizontal bar. `children` is the tooltip shown on hover and focus. */
export function BarListItem({
  label,
  value,
  max,
  formattedValue,
  children,
}: {
  label: string
  value: number
  max: number
  formattedValue: string
  children?: ReactNode
}) {
  const share = max > 0 ? value / max : 0
  return (
    <li
      tabIndex={0}
      className="group relative grid grid-cols-[minmax(0,11rem)_1fr] items-center gap-3 rounded-sm text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="truncate text-muted-foreground">{label}</span>
      {/* The right padding holds the value label, so bar widths stay proportional. */}
      <span className="border-l border-border pr-14">
        <span className="relative block h-4" style={{ width: `${share * 100}%` }}>
          <span className="block size-full rounded-r-[4px] bg-viz-series group-hover:opacity-80" />
          <span className="absolute top-1/2 left-full ml-2 -translate-y-1/2 tabular-nums">
            {formattedValue}
          </span>
        </span>
      </span>
      {children && (
        <span
          role="tooltip"
          className="pointer-events-none absolute right-0 bottom-full z-10 mb-1 hidden rounded-lg bg-popover px-3 py-2 text-popover-foreground shadow-md ring-1 ring-foreground/10 group-hover:block group-focus:block"
        >
          {children}
        </span>
      )}
    </li>
  )
}
