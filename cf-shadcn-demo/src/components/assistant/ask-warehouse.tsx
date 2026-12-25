import { Link } from 'react-router'
import { Panel } from '@/components/common/panel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { useAssistant } from '@/hooks/use-assistant'
import { formatMoney } from '@/lib/stock'
import { MAX_QUESTION, type AssistantProduct, type AssistantReply } from '../../../shared/assistant.ts'

// Товар в ответе — ссылка на его страницу. Название, цена и остаток взяты из базы.
function ProductLink({ product }: { product: AssistantProduct }) {
  return (
    <>
      <Link to={`/product/${product.id}`} className="underline">
        {product.name}
      </Link>
      {` — ${formatMoney(product.price)}, в наличии: ${product.stock} шт.`}
    </>
  )
}

function Answer({ reply }: { reply: AssistantReply }) {
  const byId = new Map(reply.products.map((product) => [product.id, product]))
  // Делим текст по меткам [[id]]: на нечётных местах оказываются id товаров.
  const parts = reply.answer.split(/\[\[([^\]]*)\]\]/)
  const inText = new Set(parts.filter((_, i) => i % 2 === 1))
  const rest = reply.products.filter((product) => !inText.has(product.id))

  return (
    <>
      <p className="whitespace-pre-line">
        {parts.map((part, i) => {
          if (i % 2 === 0) return part
          const product = byId.get(part)
          return product && <ProductLink key={i} product={product} />
        })}
      </p>
      {rest.length > 0 && (
        <ul className="list-disc pl-5">
          {rest.map((product) => (
            <li key={product.id}>
              <ProductLink product={product} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

export function AskWarehouse({ question, setQuestion, reply, error, busy, ask }: ReturnType<typeof useAssistant>) {
  return (
    <Panel title="Спросите склад" description="Например: какие мыши дешевле 1500? Что заканчивается?">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void ask()
        }}
      >
        <Input
          aria-label="Спросите склад"
          placeholder="Ваш вопрос"
          maxLength={MAX_QUESTION}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <Button type="submit" disabled={busy || !question.trim()}>
          {busy ? 'Ищу…' : 'Спросить'}
        </Button>
      </form>

      <div role="status" className="mt-3 flex flex-col gap-2 empty:hidden">
        {error && <p className="text-destructive">{error}</p>}
        {reply && <Answer reply={reply} />}
      </div>

      {reply && (
        <div className="mt-3 border-t pt-2 text-xs text-muted-foreground">
          <p>Журнал</p>
          {reply.calls.length === 0 && <p>Функция не вызывалась</p>}
          <ol className="list-decimal pl-4">
            {reply.calls.map((call, i) => (
              <li key={i} className="wrap-break-word">
                <code>
                  {call.name} {call.args}
                </code>
                {call.error ? ` — отклонён: ${call.error}` : ` — найдено товаров: ${call.found}`}
              </li>
            ))}
          </ol>
        </div>
      )}
    </Panel>
  )
}
