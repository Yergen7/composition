// Картинка в редакторе: своё фото, своё фото с улучшением нейросетью, картинка по описанию или найденная в интернете.
// Здесь только предпросмотр. Выбранная картинка попадает в KV после кнопки «Сохранить».
import { useRef, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { apiError } from '@/hooks/use-inventory'
import { requestPreview } from '@/lib/image-api'
import { preparePhoto } from '@/lib/photo'
import { useObjectUrl } from '@/lib/use-object-url'
import { verdictLabels, type ImageReview } from '../../../shared/image-review.ts'
import type { SearchResult } from '../../../shared/image-search.ts'
import type { ImageCredit, ProductFields } from '../../../shared/inventory.ts'
import { ImageCreditLine } from './image-credit'
import type { Picked } from './picked'
import { useWebImage } from './web-image'

const labels: Record<Picked['source'], string> = {
  photo: 'Ваше фото, без изменений',
  improved: 'Фото, улучшенное нейросетью',
  generated: 'Создано нейросетью по названию и описанию',
  found: 'Найдено в интернете, без изменений',
  'found-improved': 'Найдено в интернете и улучшено нейросетью',
}

// Оценка относится к конкретной картинке (blob): при смене картинки старая оценка не показывается.
type Review = { blob: Blob; result?: ImageReview; failed?: boolean }

// Сколько раз рисовать заново, если оценщик находит расхождение с описанием, и какой вердикт лучше.
const MAX_TRIES = 3
const RANK = { good: 2, doubtful: 1, bad: 0 }

// Просит другую модель посмотреть на картинку. Для улучшенного фото сравнивает с исходным.
async function requestReview(
  details: object,
  blob: Blob,
  source: Picked['source'],
  original?: Blob,
): Promise<ImageReview> {
  const form = new FormData()
  const mode = source === 'improved' || source === 'found-improved' ? 'improve' : 'generate'
  form.append('data', JSON.stringify({ mode, ...details }))
  form.append('image', blob, 'image')
  if (original) form.append('original', original, 'original')
  const res = await fetch('/api/images/review', { method: 'POST', body: form })
  if (!res.ok) throw await apiError(res)
  return (await res.json()) as ImageReview
}

export function ImagePicker({
  currentUrl,
  currentCredit,
  details,
  value,
  error,
  onChange,
  onBusy,
  onIdentity,
}: {
  currentUrl: string | null
  /** Автор и лицензия картинки, которая лежит в базе */
  currentCredit: ImageCredit | null
  /** Что сейчас введено в форме: по этому нейросеть рисует картинку и ищет её в интернете */
  details: Pick<ProductFields, 'name' | 'brand' | 'model' | 'description' | 'category' | 'color'>
  value: Picked | null
  error?: string
  onChange: (picked: Picked | null) => void
  onBusy: (busy: boolean) => void
  /** Марка и код модели, которые поиск нашёл в названии */
  onIdentity: (identity: SearchResult['identity']) => void
}) {
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [review, setReview] = useState<Review | null>(null)
  const [progress, setProgress] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const photoUrl = useObjectUrl(photo)
  const pickedUrl = useObjectUrl(value?.blob ?? null)

  // Пока что-то делается, блокируем кнопки здесь и «Сохранить» в редакторе.
  const setWorking = (working: boolean) => {
    setBusy(working)
    onBusy(working)
  }

  // Другая модель смотрит на готовую картинку. Это подсказка: сохранить можно и без неё.
  async function evaluate(blob: Blob, source: Picked['source'], original?: Blob) {
    setReview({ blob })
    try {
      setReview({ blob, result: await requestReview(details, blob, source, original) })
    } catch {
      setReview({ blob, failed: true })
    }
  }

  async function run(source: Picked['source'], make: () => Promise<{ blob: Blob; original?: Blob }>) {
    setWorking(true)
    setMessage('')
    try {
      const { blob, original } = await make()
      onChange({ blob, source })
      void evaluate(blob, source, original)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Не получилось')
    } finally {
      setWorking(false)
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
    run('improved', async () => {
      const original = await preparePhoto(photo!, 511, true)
      return { blob: await requestPreview({ mode: 'improve' }, original), original }
    })
  // Рисует по названию и описанию. Если оценщик находит расхождение (лишняя антенна, не те порты, кривая надпись),
  // рисует заново, до трёх раз, и оставляет лучшую попытку.
  async function generate() {
    setWorking(true)
    setMessage('')
    try {
      let best: { blob: Blob; result: ImageReview | null } | null = null
      for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
        // Нейросеть отдаёт крупную картинку: уменьшаем, чтобы не занимать лишнее место в KV.
        const blob = await preparePhoto(await requestPreview({ mode: 'generate', ...details }), 640)
        const result = await requestReview(details, blob, 'generated').catch(() => null)
        if (!best || (result && (!best.result || RANK[result.verdict] > RANK[best.result.verdict]))) best = { blob, result }
        if (!result || result.verdict === 'good') break
        if (attempt < MAX_TRIES) setProgress(`Попытка ${attempt} не подошла: ${result.comment} Рисую заново (${attempt + 1} из ${MAX_TRIES})…`)
      }
      onChange({ blob: best!.blob, source: 'generated' })
      setReview({ blob: best!.blob, result: best!.result ?? undefined, failed: !best!.result })
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Не получилось')
    } finally {
      setProgress('')
      setWorking(false)
    }
  }

  const web = useWebImage({ details, onChange, onBusy: setWorking, evaluate, onDraw: generate, onIdentity })

  const shown = pickedUrl ?? currentUrl
  const credit = value ? value.credit : currentCredit
  const verdict = review && review.blob === value?.blob ? review : null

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
      {credit && <ImageCreditLine credit={credit} />}

      {verdict && (
        <div aria-live="polite" className="flex max-w-prose flex-col gap-1 rounded-md border p-2 text-sm">
          {verdict.result ? (
            <>
              <p className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground">Нейросеть посмотрела на картинку:</span>
                <Badge
                  variant={
                    verdict.result.verdict === 'good' ? 'secondary' : verdict.result.verdict === 'bad' ? 'destructive' : 'outline'
                  }
                >
                  {verdictLabels[verdict.result.verdict]}
                </Badge>
              </p>
              <p>{verdict.result.comment}</p>
              <p className="text-xs text-muted-foreground">
                Это мнение нейросети, она может ошибаться.
                {verdict.result.verdict !== 'good' && ' Можно сделать картинку ещё раз.'}
              </p>
            </>
          ) : (
            <p className="text-muted-foreground">
              {verdict.failed ? 'Оценить картинку не получилось: посмотрите на неё сами.' : 'Нейросеть смотрит на картинку…'}
            </p>
          )}
        </div>
      )}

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
        <Button type="button" variant="outline" size="sm" onClick={() => void web.start()} disabled={!details.name.trim()}>
          Найти в интернете
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={generate} disabled={!details.name.trim()}>
          {value?.source === 'generated' ? 'Создать ещё раз' : 'Создать по названию и описанию'}
        </Button>
        {value && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
            Не менять картинку
          </Button>
        )}
      </div>

      {web.panel}

      <p role="status" className="text-sm text-destructive">
        {message || error}
      </p>
      {busy && <p className="text-sm text-muted-foreground">{progress || 'Нейросеть работает, это займёт несколько секунд…'}</p>}
    </fieldset>
  )
}
