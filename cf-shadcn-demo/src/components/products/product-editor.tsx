// Окно редактора: добавить товар, изменить любое поле, удалить.
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { ImagePicker } from '@/components/products/image-picker'
import type { Picked } from '@/components/products/picked'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ApiError } from '@/hooks/use-inventory'
import {
  COLORS,
  imageUrl,
  MAX_DESCRIPTION,
  validateProduct,
  type FieldErrors,
  type ImageCredit,
  type Product,
  type ProductFields,
} from '../../../shared/inventory.ts'

type Form = Record<keyof ProductFields, string>

const toForm = (product: Product | null): Form => ({
  name: product?.name ?? '',
  brand: product?.brand ?? '',
  model: product?.model ?? '',
  description: product?.description ?? '',
  category: product?.category ?? '',
  color: product?.color ?? '',
  price: product ? String(product.price) : '',
  stock: String(product?.stock ?? 1),
  minStock: String(product?.minStock ?? 3),
})

// Пустое поле — это не ноль, а «не заполнено».
const number = (text: string) => (text.trim() === '' ? NaN : Number(text))

const toFields = (form: Form): ProductFields => ({
  name: form.name.trim(),
  brand: form.brand.trim(),
  model: form.model.trim(),
  description: form.description.trim(),
  category: form.category.trim(),
  color: form.color,
  price: number(form.price),
  stock: number(form.stock),
  minStock: number(form.minStock),
})

const control =
  'rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive'

function Field({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }) => ReactNode
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-error` : undefined })}
      {error && (
        <p id={`${id}-error`} className="text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

export function ProductEditor({
  product,
  deleted,
  categories,
  onSave,
  onDelete,
  onClose,
}: {
  /** null — новый товар */
  product: Product | null
  /** Пока окно было открыто, товар удалили на другом устройстве */
  deleted: boolean
  categories: string[]
  onSave: (
    id: string | null,
    fields: Partial<ProductFields>,
    image: Blob | null,
    credit: ImageCredit | null,
  ) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  // Каким товар был при открытии: на сервер уходят только поля, которые вы изменили.
  const [initial] = useState(() => toForm(product))
  const [form, setForm] = useState(initial)
  const [touched, setTouched] = useState<Partial<Record<keyof ProductFields, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [serverErrors, setServerErrors] = useState<FieldErrors>({})
  const [picked, setPicked] = useState<Picked | null>(null)
  const [drawing, setDrawing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  const fields = toFields(form)
  const errors = validateProduct(fields)
  const errorFor = (key: keyof ProductFields) =>
    serverErrors[key] ?? (submitted || touched[key] ? errors[key] : undefined)

  const set = (key: keyof ProductFields, value: string) => {
    setForm((current) => ({ ...current, [key]: value }))
    setTouched((current) => ({ ...current, [key]: true }))
    setServerErrors({})
    setMessage('')
  }
  const bind = (key: keyof ProductFields) => ({
    value: form[key],
    onChange: (event: { target: { value: string } }) => set(key, event.target.value),
  })

  async function run(action: () => Promise<void>) {
    setSaving(true)
    setMessage('')
    try {
      await action()
      onClose()
    } catch (e) {
      if (e instanceof ApiError) setServerErrors(e.fields)
      setMessage(`Не получилось: ${e instanceof Error ? e.message : 'неизвестная ошибка'}`)
      setSaving(false)
    }
  }

  const handleSubmit: NonNullable<ComponentProps<'form'>['onSubmit']> = (event) => {
    event.preventDefault()
    setSubmitted(true)
    if (Object.keys(errors).length) {
      setMessage('Исправьте поля с подсказками — пока не сохранено.')
      return
    }
    const changed = product
      ? (Object.fromEntries(
          Object.entries(fields).filter(([key]) => form[key as keyof Form] !== initial[key as keyof Form]),
        ) as Partial<ProductFields>)
      : fields
    void run(() => onSave(product?.id ?? null, changed, picked?.blob ?? null, picked?.credit ?? null))
  }

  const busy = saving || drawing

  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      aria-label={product ? 'Изменить товар' : 'Новый товар'}
      className="m-auto max-h-[92svh] w-[min(40rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border bg-card p-4 text-card-foreground shadow-lg backdrop:bg-black/40"
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-semibold">{product ? 'Изменить товар' : 'Новый товар'}</h2>
        {deleted && (
          <p role="alert" className="text-sm text-destructive">
            Этот товар только что удалили на другом устройстве.
          </p>
        )}

        <Field label="Название" error={errorFor('name')}>
          {(props) => <Input {...props} {...bind('name')} />}
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Марка" error={errorFor('brand')}>
            {(props) => <Input {...props} {...bind('brand')} placeholder="TP-Link" />}
          </Field>
          <Field label="Код модели" error={errorFor('model')}>
            {(props) => <Input {...props} {...bind('model')} placeholder="LS1005G" />}
          </Field>
        </div>
        <Field label="Описание" error={errorFor('description')}>
          {(props) => (
            <textarea {...props} {...bind('description')} rows={3} maxLength={MAX_DESCRIPTION} className={`${control} py-1.5`} />
          )}
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Категория" error={errorFor('category')}>
            {(props) => <Input {...props} {...bind('category')} list="editor-categories" />}
          </Field>
          <Field label="Цвет" error={errorFor('color')}>
            {(props) => (
              <select {...props} {...bind('color')} className={`${control} h-8`}>
                <option value="">Не указан</option>
                {COLORS.map((color) => (
                  <option key={color}>{color}</option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <datalist id="editor-categories">
          {categories.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Цена, ₸" error={errorFor('price')}>
            {(props) => <Input {...props} {...bind('price')} type="number" min={0} step={1} />}
          </Field>
          <Field label="Остаток" error={errorFor('stock')}>
            {(props) => <Input {...props} {...bind('stock')} type="number" min={0} step={1} />}
          </Field>
          <Field label="Минимальный остаток" error={errorFor('minStock')}>
            {(props) => <Input {...props} {...bind('minStock')} type="number" min={0} step={1} />}
          </Field>
        </div>

        <ImagePicker
          currentUrl={product ? imageUrl(product) : null}
          currentCredit={product?.imageCredit ?? null}
          details={fields}
          value={picked}
          error={serverErrors.image}
          onChange={setPicked}
          onBusy={setDrawing}
          onIdentity={({ brand, model }) =>
            // Подставляем найденное в названии, только если вы сами ничего не ввели.
            setForm((current) => (current.brand || current.model ? current : { ...current, brand, model }))
          }
        />

        <p role="status" className="text-sm text-destructive">
          {message}
        </p>

        {confirming && product ? (
          <div role="alertdialog" aria-label="Подтвердите удаление" className="flex flex-col gap-2 rounded-lg border border-destructive p-3">
            <p className="text-sm">Удалить «{product.name}»? Вернуть товар из приложения будет нельзя.</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="destructive" disabled={busy} onClick={() => void run(() => onDelete(product.id))}>
                Да, удалить
              </Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirming(false)}>
                Не удалять
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy || deleted}>
              {saving ? 'Сохраняю…' : 'Сохранить'}
            </Button>
            <Button type="button" variant="outline" onClick={onClose}>
              Отмена
            </Button>
            {product && !deleted && (
              <Button type="button" variant="destructive" className="ml-auto" disabled={busy} onClick={() => setConfirming(true)}>
                Удалить товар
              </Button>
            )}
          </div>
        )}
      </form>
    </dialog>
  )
}
