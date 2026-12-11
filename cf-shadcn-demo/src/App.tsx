import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

type HelloResponse = {
  message: string
  runtime: string
  time: string
  colo: string
}

function App() {
  const [data, setData] = useState<HelloResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function callWorker() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/hello')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setData((await res.json()) as HelloResponse)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex flex-wrap gap-2">
            <Badge>Vite</Badge>
            <Badge variant="secondary">React</Badge>
            <Badge variant="secondary">shadcn/ui</Badge>
            <Badge variant="outline">Cloudflare</Badge>
          </div>
          <CardTitle className="pt-2 text-2xl">Cloudflare + Vite demo</CardTitle>
          <CardDescription>
            Фронтенд на React и shadcn/ui, API — Cloudflare Worker, который
            запускается прямо в dev-сервере Vite через @cloudflare/vite-plugin.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {error && <p className="text-sm text-destructive">Ошибка: {error}</p>}
          {data ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted-foreground">message</dt>
              <dd>{data.message}</dd>
              <dt className="text-muted-foreground">runtime</dt>
              <dd>{data.runtime}</dd>
              <dt className="text-muted-foreground">colo</dt>
              <dd>{data.colo}</dd>
              <dt className="text-muted-foreground">time</dt>
              <dd>{data.time}</dd>
            </dl>
          ) : (
            !error && (
              <p className="text-sm text-muted-foreground">
                Нажмите кнопку, чтобы вызвать <code>/api/hello</code>.
              </p>
            )
          )}
        </CardContent>

        <CardFooter>
          <Button onClick={callWorker} disabled={loading}>
            {loading ? 'Загрузка…' : 'Вызвать Worker'}
          </Button>
        </CardFooter>
      </Card>
    </main>
  )
}

export default App
