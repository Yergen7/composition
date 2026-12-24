// Рисует картинки всех товаров нейросетью Workers AI и кладёт их в KV.
//   node scripts/generate-ai-images.ts           — в KV в Cloudflare
//   node scripts/generate-ai-images.ts --local   — в локальное хранилище (для npm run dev)
// Готовые картинки остаются в .cloudflare/ai-images, повторный запуск лимит нейросети не тратит.
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { promisify } from 'node:util'
import sharp from 'sharp'
import { imageKey } from '../shared/product-image.ts'
import { generatePhoto, type AiRunner } from '../worker/ai-image.ts'

// Те же id, что в cloudflare.config.ts.
const KV_ID = 'cef76d35894b4a2abc6870a1fa0c5327'
const DB_ID = '4fea45bc-45f8-45c8-99b8-93a3f7b02d5a'
const FOLDER = '.cloudflare/ai-images'
const AT_ONCE = 4

const local = process.argv.includes('--local')

async function cf(...args: string[]) {
  const { stdout } = await promisify(execFile)(process.execPath, ['node_modules/cf/bin/cf', ...args], {
    maxBuffer: 50 * 1024 * 1024,
  })
  return stdout
}

// Тот же интерфейс, что у env.AI в Worker'е, только через командную строку.
const ai: AiRunner = {
  async run(model, input) {
    return JSON.parse(await cf('ai', 'run', model, '--body', JSON.stringify(input)))
  },
}

// Товары берём из базы в Cloudflare. У кого картинку выбрали в редакторе (image_version), тех не трогаем.
const queue = JSON.parse(
  await cf(
    'd1', 'query', DB_ID, '--sql',
    "SELECT id, name, description, category, color FROM products WHERE image_version = '' ORDER BY sort",
  ),
)[0].results as { id: string; name: string; description: string; category: string; color: string }[]
const total = queue.length
const failed: string[] = []
let done = 0
mkdirSync(FOLDER, { recursive: true })

async function worker() {
  for (let item = queue.shift(); item; item = queue.shift()) {
    const file = `${FOLDER}/${item.id}.jpg`
    try {
      if (!existsSync(file)) {
        const photo = await generatePhoto(ai, item)
        // В списке картинка 64×64, поэтому большой оригинал не нужен.
        writeFileSync(file, await sharp(photo).resize(320, 320).jpeg({ quality: 82 }).toBuffer())
      }
      await cf(
        'kv', 'keys', 'put', imageKey(item.id),
        '--namespace-id', KV_ID,
        '--file', file,
        '--metadata', JSON.stringify({ type: 'image/jpeg' }),
        ...(local ? ['--local'] : []),
      )
      console.log(`${++done} из ${total}`)
    } catch (error) {
      failed.push(item.id)
      console.error(`Товар ${item.id}:`, error instanceof Error ? error.message.slice(0, 500) : error)
    }
  }
}

await Promise.all(Array.from({ length: AT_ONCE }, worker))
console.log(`Готово: ${done} из ${total}`)
if (failed.length) {
  console.log(`Не получились: ${failed.join(', ')}. Запустите скрипт ещё раз.`)
  process.exitCode = 1
}
