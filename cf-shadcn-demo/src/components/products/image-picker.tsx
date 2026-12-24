// Картинка в редакторе: своё фото как есть, своё фото, улучшенное нейросетью, или картинка по описанию.
// Здесь только предпросмотр. Выбранная картинка попадает в KV после кнопки «Сохранить».
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { apiError } from '@/hooks/use-inventory'
import { preparePhoto } from '@/lib/photo'
import type { ProductFields } from '../../../shared/inventory.ts'

export type Picked = { blob: Blob; source: 'photo' | 'improved' | 'generated' }

const labels = {
  photo: 'Ваше фото, без изменений',
  improved: 'Фото, улучшенное нейросетью',
  generated: 'Создано нейросетью по названию и описанию',
}

// Адрес для показа картинки, которая пока есть только в памяти браузера.
function useObjectUrl(blob: Blob | null) {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob])
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url])
  return url
}

async function requestPreview(data: object, image?: Blob) {
  const form = new FormData()
  form.append('data', JSON.stringify(data))
  if (image) form.append('image', image, 'image')
  const res = await fetch('/api/images/preview', { method: 'POST', body: form })
  if (!res.ok) throw await apiError(res)
  return res.blob()
}

export function ImagePicker({
  currentUrl,
  details,
  value,
  error,
  onChange,
  onBusy,
}: {
  currentUrl: string | null
  /** Что сейчас введено в форме: по этому нейросеть рисует картинку */
  details: Pick<ProductFields, 'name' | 'description' | 'category' | 'color'>
  value: Picked | null
  error?: string
  onChange: (picked: Picked | null) => void
  onBusy: (busy: boolean) => void
}) {
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const photoUrl = useObjectUrl(photo)
  const pickedUrl = useObjectUrl(value?.blob ?? null)

  async function run(source: Picked['source'], make: () => Promise<Blob>) {
    setBusy(true)
    onBusy(true)
    setMessage('')
    try {
      onChange({ blob: await make(), source })
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Не получилось')
    } finally {
      setBusy(false)
      onBusy(false)
    }
  }

  async function choosePhoto(file: File | undefined) {
    if (!file) return
    setMessage('')
    try {
      const prepared = await preparePhoto(file, 1024)
      setPhoto(prepared)
      onChange({ blob: prepared, source: 'photo' })
    } catch {
      setMessage('Этот файл не открывается как картинка. Подойдут JPEG, PNG и WebP.')
    }
  }

  // Модели нужно квадратное фото меньше 512×512.
  const improve = () =>
    run('improved', async () => requestPreview({ mode: 'improve' }, await preparePhoto(photo!, 511, true)))
  // Нейросеть отдаёт крупную картинку: уменьшаем, чтобы не занимать лишнее место в KV.
  const generate = () =>
    run('generated', async () => preparePhoto(await requestPreview({ mode: 'generate', ...details }), 640))

  const shown = pickedUrl ?? currentUrl

  return (
    <fieldset className="flex flex-col gap-2" disabled={busy}>
      <legend className="mb-1 text-sm">Картинка</legend>
      <div className="flex flex-wrap items-start gap-3">
        <figure className="flex flex-col gap-1">
          {shown ? (
            <img src={shown} alt="Картинка товара" className="size-40 rounded-md border bg-muted object-contain" />
          ) : (
            <div className="flex size-40 items-center justify-center rounded-md border bg-muted text-sm text-muted-foreground">
              Нет картинки
            </div>
          )}
          <figcaption className="w-40 text-xs text-muted-foreground">
            {value ? `${labels[value.source]}. Сохранится после «Сохранить».` : currentUrl ? 'Сейчас в базе' : ''}
          </figcaption>
        </figure>
        {value?.source === 'improved' && photoUrl && (
          <figure className="flex flex-col gap-1">
            <img src={photoUrl} alt="Ваше фото" className="size-40 rounded-md border bg-muted object-contain" />
            <figcaption className="w-40 text-xs text-muted-foreground">Было: ваше фото</figcaption>
          </figure>
        )}
      </div>

      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          void choosePhoto(event.target.files?.[0])
          event.target.value = ''
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
          Загрузить своё фото
        </Button>
        {photo && value?.source !== 'photo' && (
          <Button type="button" variant="outline" size="sm" onClick={() => onChange({ blob: photo, source: 'photo' })}>
            Оставить фото как есть
          </Button>
        )}
        {photo && (
          <Button type="button" variant="outline" size="sm" onClick={improve}>
            {value?.source === 'improved' ? 'Улучшить ещё раз' : 'Улучшить через ИИ'}
          </Button>
        )}
        <Button type="button" variant="outline" size="sm" onClick={generate} disabled={!details.name.trim()}>
          {value?.source === 'generated' ? 'Создать ещё раз' : 'Создать по названию и описанию'}
        </Button>
        {value && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
            Не менять картинку
          </Button>
        )}
      </div>
      <p role="status" className="text-sm text-destructive">
        {message || error}
      </p>
      {busy && <p className="text-sm text-muted-foreground">Нейросеть рисует, это займёт несколько секунд…</p>}
    </fieldset>
  )
}
