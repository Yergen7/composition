import { bindings, defineConfig, exports } from 'cf/config'
import * as entrypoint from './worker/index.ts' with { type: 'cf-worker' }

export default defineConfig(() => ({
  worker: {
    name: 'cf-shadcn-demo',
    compatibilityDate: '2026-12-01',
    entrypoint,
    exports: {
      // Durable Object, который рассылает остатки по WebSocket
      StockRoom: exports.durableObject({ storage: 'sqlite' }),
    },
    env: {
      // База D1 с остатками; в Worker'е она доступна как env.DB
      DB: bindings.d1({ name: 'cf-shadcn-demo-db', id: '4fea45bc-45f8-45c8-99b8-93a3f7b02d5a' }),
    },
    assets: {
      // Single-page app: unknown paths fall back to index.html
      notFoundHandling: 'single-page-application',
    },
  },
}))
