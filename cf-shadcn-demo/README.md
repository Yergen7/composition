# cf-shadcn-demo

Demo: **Vite + React + TypeScript + Tailwind v4 + shadcn/ui + Cloudflare Vite plugin**.

- `src/` — React frontend (shadcn/ui components in `src/components/ui`)
- `worker/index.ts` — Cloudflare Worker, serves `/api/*`
- `cloudflare.config.ts` — Worker config read by `@cloudflare/vite-plugin` (v2)

```sh
npm install
npm run dev      # Vite dev server, Worker runs in workerd
npm run build    # builds client + Worker into .cloudflare/output
npm run preview  # preview the build in the Workers runtime
```

Add more shadcn components: `npx shadcn@latest add dialog`.
