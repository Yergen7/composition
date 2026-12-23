// Рисует картинки всех товаров из прайса и кладёт их в KV.
//   node scripts/upload-images.ts --local   — в локальное хранилище (для npm run dev)
//   node scripts/upload-images.ts           — в KV в Cloudflare
import { execFileSync } from 'node:child_process'
import { imageKey, productImage } from '../shared/product-image.ts'
import { products } from '../worker/products.ts'

// Тот же id, что у привязки IMAGES в cloudflare.config.ts.
const NAMESPACE_ID = 'cef76d35894b4a2abc6870a1fa0c5327'
// Windows не принимает слишком длинные команды, поэтому отправляем частями.
const MAX_BODY = 20_000

const local = process.argv.includes('--local')
const batches: { key: string; value: string }[][] = [[]]
for (const product of products) {
  const entry = { key: imageKey(product.id), value: productImage(product) }
  const last = batches[batches.length - 1]
  if (last.length && JSON.stringify([...last, entry]).length > MAX_BODY) batches.push([entry])
  else last.push(entry)
}

let written = 0
for (const batch of batches) {
  const output = execFileSync(
    process.execPath,
    [
      'node_modules/cf/bin/cf',
      'kv', 'keys', 'bulk-put',
      '--namespace-id', NAMESPACE_ID,
      '--body', JSON.stringify(batch),
      ...(local ? ['--local'] : []),
    ],
    { encoding: 'utf8' },
  )
  if (/"unsuccessful_keys":\s*\[\s*"/.test(output)) throw new Error(`Не все картинки записались:\n${output}`)
  written += batch.length
  console.log(`${written} из ${products.length}`)
}
