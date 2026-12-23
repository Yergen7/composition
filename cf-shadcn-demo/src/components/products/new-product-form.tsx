import { useState, type ComponentProps, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { COLORS, type NewProduct } from '../../../shared/inventory.ts'

const EMPTY = { name: '', category: '', stock: '1', minStock: '3', price: '', color: '' }

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      {children}
    </label>
  )
}

export function NewProductForm({
  categories,
  onAdd,
}: {
  categories: string[]
  onAdd: (product: NewProduct) => Promise<void>
}) {
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  // Свойства поля: значение из state и обработчик, который это значение меняет.
  const field = (key: keyof typeof EMPTY) => ({
    value: form[key],
    required: true,
    onChange: (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value }),
  })
  const count = { type: 'number', min: 0, step: 1 } as const

  const handleSubmit: NonNullable<ComponentProps<'form'>['onSubmit']> = async (event) => {
    event.preventDefault()
    setSaving(true)
    setMessage('')
    try {
      await onAdd({
        name: form.name,
        category: form.category,
        stock: Number(form.stock),
        minStock: Number(form.minStock),
        price: Number(form.price),
        color: form.color,
      })
      setMessage(`Добавлено: «${form.name.trim()}», категория «${form.category.trim()}»`)
      setForm(EMPTY)
    } catch (e) {
      setMessage(`Не удалось добавить: ${e instanceof Error ? e.message : 'неизвестная ошибка'}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Название">
          <Input {...field('name')} maxLength={300} />
        </Field>
        <Field label="Категория">
          <Input {...field('category')} maxLength={100} list="new-product-categories" />
        </Field>
        <Field label="Цвет">
          <select
            value={form.color}
            onChange={(event) => setForm({ ...form, color: event.target.value })}
            className="h-8 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <option value="">Не указан</option>
            {COLORS.map((color) => (
              <option key={color}>{color}</option>
            ))}
          </select>
        </Field>
      </div>
      <datalist id="new-product-categories">
        {categories.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Количество">
          <Input {...field('stock')} {...count} />
        </Field>
        <Field label="Минимальный остаток">
          <Input {...field('minStock')} {...count} />
        </Field>
        <Field label="Цена, ₸">
          <Input {...field('price')} {...count} />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? 'Добавляю…' : 'Добавить товар'}
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {message}
        </p>
      </div>
    </form>
  )
}
