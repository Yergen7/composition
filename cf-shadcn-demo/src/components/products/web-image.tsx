// «Найти в интернете»: поиск картинки в каталоге Icecat и в Wikimedia Commons, выбор лучшей, улучшение нейросетью, «до» и «после».
import { useRef, useState, type ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { apiError } from '@/hooks/use-inventory'
import { requestPreview } from '@/lib/image-api'
import { preparePhoto } from '@/lib/photo'
import { useObjectUrl } from '@/lib/use-object-url'
import { cn } from '@/lib/utils'
import { verdictLabels } from '../../../shared/image-review.ts'
import type { SearchResult } from '../../../shared/image-search.ts'
import type { ProductFields } from '../../../shared/inventory.ts'
import { ImageCreditLine } from './image-credit'
import type { Picked } from './picked'
import { SideButton } from './side-button'

type Side = 'before' | 'after'
// Что известно про одну найденную картинку: оригинал, улучшенная версия и какая из них выбрана.
type Stage = { state: 'loading' | 'improving' | 'ready' | 'failed'; side: Side; before?: Blob; after?: Blob; error?: string }
type Web = { status: 'searching' } | { status: 'error'; message: string } | { status: 'done'; result: SearchResult }

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Не получилось')

export function useWebImage({
  details,
  onChange,
  onBusy,
  evaluate,
  onDraw,
  onIdentity,
}: {
  details: Pick<ProductFields, 'name' | 'brand' | 'model' | 'category'>
  onChange: (picked: Picked) => void
  onBusy: (busy: boolean) => void
  /** Просит другую модель оценить улучшенную картинку */
  evaluate: (blob: Blob, source: Picked['source'], original?: Blob) => Promise<void>
  /** «Нарисовать нейросетью», если из найденного ничего не подошло */
  onDraw: () => void
  /** Марка и код модели, по которым искали */
  onIdentity: (identity: SearchResult['identity']) => void
}) {
  const [web, setWeb] = useState<Web | null>(null)
  const [chosen, setChosen] = useState<number | null>(null)
  const [stages, setStages] = useState<Record<number, Stage>>({})
  // Копии в ref нужны, чтобы асинхронные шаги видели свежие значения.
  const stagesRef = useRef<Record<number, Stage>>({})
  const chosenRef = useRef<number | null>(null)
  const resultRef = useRef<SearchResult | null>(null)

  const stage = chosen === null ? undefined : stages[chosen]
  const beforeUrl = useObjectUrl(stage?.before ?? null)
  const afterUrl = useObjectUrl(stage?.after ?? null)

  function patch(index: number, change: Partial<Stage>) {
    const previous = stagesRef.current[index] as Stage | undefined
    stagesRef.current = {
      ...stagesRef.current,
      [index]: { state: 'loading', side: 'after', ...previous, ...change },
    }
    setStages(stagesRef.current)
  }

  // Кладёт в «Сохранить» то, что выбрано: оригинал или улучшенную версию.
  function select(index: number) {
    const candidate = resultRef.current?.candidates[index]
    const current = stagesRef.current[index]
    if (!candidate || !current?.before || chosenRef.current !== index) return
    if (current.side === 'after' && current.after) {
      onChange({ blob: current.after, source: 'found-improved', credit: { ...candidate.credit, changed: true } })
    } else {
      onChange({ blob: current.before, source: 'found', credit: candidate.credit })
    }
  }

  // Улучшает оригинал: чистый фон и ровный свет, сам товар остаётся тем же.
  async function improve(index: number) {
    const before = stagesRef.current[index]?.before
    if (!before) return
    onBusy(true)
    patch(index, { state: 'improving', error: undefined })
    try {
      const original = await preparePhoto(before, 511, true) // модели нужно квадратное фото меньше 512×512
      const after = await requestPreview({ mode: 'improve' }, original)
      patch(index, { after, state: 'ready', side: 'after' })
      select(index)
      if (chosenRef.current === index) void evaluate(after, 'found-improved', original)
    } catch (e) {
      patch(index, { state: 'failed', error: errorText(e) })
    } finally {
      onBusy(false)
    }
  }

  async function choose(index: number) {
    const candidate = resultRef.current?.candidates[index]
    if (!candidate) return
    chosenRef.current = index
    setChosen(index)
    if (stagesRef.current[index]?.before) {
      select(index)
      return
    }
    onBusy(true)
    try {
      patch(index, { state: 'loading' })
      const res = await fetch(candidate.thumbUrl)
      if (!res.ok) throw new Error('Картинка сейчас не открывается')
      // Перекодируем в JPEG: заодно из файла уходят скрытые данные.
      const before = await preparePhoto(await res.blob(), 1024)
      // Фото из каталога уже на чистом фоне, а нейросеть могла бы изменить детали: улучшаем его только по кнопке.
      if (candidate.source === 'icecat') {
        patch(index, { before, state: 'ready', side: 'before' })
        select(index)
        return
      }
      patch(index, { before, state: 'improving' })
      select(index) // пока идёт улучшение, оригинал уже можно сохранить
      await improve(index)
    } catch (e) {
      patch(index, { state: 'failed', error: errorText(e) })
    } finally {
      onBusy(false)
    }
  }

  function pickSide(index: number, side: Side) {
    patch(index, { side })
    select(index)
  }

  async function start() {
    onBusy(true)
    stagesRef.current = {}
    setStages({})
    chosenRef.current = null
    setChosen(null)
    resultRef.current = null
    setWeb({ status: 'searching' })
    try {
      const res = await fetch('/api/images/search', {
        method: 'POST',
        body: JSON.stringify({ name: details.name, brand: details.brand, model: details.model, category: details.category }),
      })
      if (!res.ok) throw await apiError(res)
      const result = (await res.json()) as SearchResult
      resultRef.current = result
      setWeb({ status: 'done', result })
      onIdentity(result.identity)
      if (result.best !== null) await choose(result.best)
    } catch (e) {
      setWeb({ status: 'error', message: errorText(e) })
    } finally {
      onBusy(false)
    }
  }

  const draw = (
    <Button type="button" variant="outline" size="sm" onClick={onDraw} disabled={!details.name.trim()}>
      Нарисовать нейросетью
    </Button>
  )

  let panel: ReactNode = null
  if (web?.status === 'searching') {
    panel = <p className="text-muted-foreground">Ищу фото по марке и коду модели в каталоге Icecat, потом в Wikimedia Commons…</p>
  } else if (web?.status === 'error') {
    panel = (
      <>
        <p className="text-destructive">{web.message}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void start()} disabled={!details.name.trim()}>
            Повторить поиск
          </Button>
          {draw}
        </div>
      </>
    )
  } else if (web?.status === 'done') {
    const { result } = web
    const fromIcecat = chosen !== null && result.candidates[chosen].source === 'icecat'
    const credit = chosen === null ? null : result.candidates[chosen].credit
    const selected: Side = stage?.after ? stage.side : 'before'
    panel = (
      <>
        <p className="text-muted-foreground">
          {result.identity.brand || result.identity.model
            ? `Искали: ${result.identity.brand || 'марка не указана'}, ${result.identity.model || 'код не указан'}. `
            : ''}
          {result.catalog}
          {result.queries.length > 0 &&
            ` Запросы в Wikimedia Commons: ${result.queries.map((query) => `«${query}»`).join(', ')}, картинок: ${result.candidates.length}.`}
        </p>
        <p className="font-medium">{result.message}</p>
        {result.best === null && <div>{draw}</div>}

        {result.candidates.length > 0 && (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {result.candidates.map((candidate, index) => (
              <li key={candidate.thumbUrl}>
                <button
                  type="button"
                  aria-pressed={chosen === index}
                  onClick={() => void choose(index)}
                  className={cn(
                    'flex h-full w-full flex-col gap-1 rounded-md border p-1.5 text-left',
                    chosen === index && 'border-primary ring-2 ring-primary/40',
                  )}
                >
                  <img
                    src={candidate.thumbUrl}
                    alt={`Найденная картинка ${index + 1}`}
                    loading="lazy"
                    className="aspect-square w-full rounded bg-muted object-contain"
                  />
                  <span className="flex flex-wrap items-center gap-1 text-xs">
                    <span className="font-medium">№{index + 1}</span>
                    <Badge
                      variant={candidate.verdict === 'good' ? 'secondary' : candidate.verdict === 'bad' ? 'destructive' : 'outline'}
                    >
                      {candidate.exact && candidate.verdict !== 'bad'
                        ? 'Точная модель'
                        : candidate.verdict === 'doubtful' && (result.identity.brand || result.identity.model)
                          ? 'Похожий товар'
                          : verdictLabels[candidate.verdict]}
                    </Badge>
                    {candidate.source === 'commons' && <span>{candidate.score}/10</span>}
                    {result.best === index && candidate.source === 'commons' && <span className="font-medium">· выбрала модель</span>}
                    {candidate.year > 0 && <span className="text-muted-foreground">· загружено в {candidate.year}</span>}
                  </span>
                  <span className="line-clamp-4 text-xs text-muted-foreground">{candidate.comment}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {chosen !== null && stage && credit && (
          <div className="flex flex-col gap-2 border-t pt-2">
            <p className="font-medium">
              {fromIcecat && !stage.after
                ? `Картинка №${chosen + 1} сохранится как есть. Улучшать её не обязательно: нейросеть может изменить детали.`
                : `Картинка №${chosen + 1}: до и после улучшения. Сохранится та, которую вы выберете.`}
            </p>
            <div className="flex flex-wrap gap-3">
              <SideButton
                label={fromIcecat && !stage.after ? 'Фото' : 'До'}
                caption={fromIcecat ? 'Фото из Icecat' : 'Оригинал с Commons'}
                url={beforeUrl}
                selected={selected === 'before'}
                disabled={!stage.before}
                onSelect={() => pickSide(chosen, 'before')}
              >
                Загружаю…
              </SideButton>
              {(!fromIcecat || stage.after || stage.state !== 'ready') && <SideButton
                label="После"
                caption="Улучшено нейросетью"
                url={afterUrl}
                selected={selected === 'after'}
                disabled={!stage.after}
                onSelect={() => pickSide(chosen, 'after')}
              >
                {stage.state === 'improving' ? 'Улучшаю…' : stage.state === 'failed' ? 'Не получилось' : '…'}
              </SideButton>}
            </div>
            {stage.state === 'failed' && (
              <p className="text-destructive">
                {stage.before ? 'Улучшить не получилось' : 'Картинку открыть не получилось'}: {stage.error?.replace(/\.$/, '')}.
                {stage.before && ' Оригинал можно сохранить как есть.'}
              </p>
            )}
            {stage.before && (stage.state === 'failed' || stage.state === 'ready') && (
              <div>
                <Button type="button" variant="outline" size="sm" onClick={() => void improve(chosen)}>
                  {stage.after || stage.state === 'failed' ? 'Улучшить ещё раз' : 'Улучшить нейросетью'}
                </Button>
              </div>
            )}
            <ImageCreditLine credit={{ ...credit, changed: selected === 'after' }} />
          </div>
        )}
      </>
    )
  }

  return {
    start,
    panel: panel && (
      <div aria-live="polite" className="flex flex-col gap-2 rounded-md border p-2 text-sm">
        {panel}
      </div>
    ),
  }
}
