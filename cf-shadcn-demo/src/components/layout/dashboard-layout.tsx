import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function DashboardLayout({ children }: { children: ReactNode }) {
  return <div className="flex min-h-svh flex-col bg-muted/40 md:flex-row">{children}</div>
}

export function Sidebar({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="border-b bg-sidebar p-4 md:w-56 md:shrink-0 md:border-r md:border-b-0">
      <p className="mb-3 px-2 font-heading text-base font-semibold">{title}</p>
      <nav className="flex gap-1 md:flex-col">{children}</nav>
    </aside>
  )
}

export function SidebarItem({
  active,
  onSelect,
  children,
}: {
  active: boolean
  onSelect: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm outline-none hover:bg-sidebar-accent focus-visible:ring-3 focus-visible:ring-ring/50 [&_svg]:size-4',
        active && 'bg-sidebar-accent font-medium',
      )}
    >
      {children}
    </button>
  )
}

export function PageContent({ children }: { children: ReactNode }) {
  return <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 md:p-6">{children}</main>
}

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  /** Header actions */
  children?: ReactNode
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-heading text-2xl font-semibold">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </header>
  )
}
