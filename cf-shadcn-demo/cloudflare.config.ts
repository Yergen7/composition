import { defineConfig } from 'cf/config'
import * as entrypoint from './worker/index.ts' with { type: 'cf-worker' }

export default defineConfig(() => ({
  worker: {
    name: 'cf-shadcn-demo',
    compatibilityDate: '2026-12-01',
    entrypoint,
    assets: {
      // Single-page app: unknown paths fall back to index.html
      notFoundHandling: 'single-page-application',
    },
  },
}))
