// Картинка товара, нарисованная нейросетью Workers AI (привязка AI).
import { categoryKind, productKind } from '../shared/product-image.ts'

// Модель понимает запросы на английском. Одна картинка стоит около 58 нейронов из 10 000 бесплатных в день.
const IMAGE_MODEL = '@cf/black-forest-labs/flux-1-schnell'

type Item = { name: string; description?: string; category: string; color?: string }
// То, что нужно от Workers AI. Этому подходит и env.AI, и обёртка из scripts/generate-ai-images.ts.
export type AiRunner = { run(model: string, input: Record<string, unknown>): Promise<unknown> }

// Как назвать по-английски виды товаров, которые мы распознаём по названию.
const kinds: Record<string, string> = {
  laptopScreen: 'replacement laptop LCD screen panel',
  motherboard: 'computer motherboard',
  cpu: 'computer processor chip',
  fan: 'PC case cooling fan',
  cpuCooler: 'CPU air cooler with heatsink and fan',
  paste: 'syringe of thermal paste',
  pad: 'thermal pad sheet',
  ram: 'RAM memory module',
  ssd: '2.5 inch SATA SSD drive',
  m2: 'M.2 NVMe SSD stick',
  externalDisk: 'external portable hard drive',
  diskAdapter: 'hard drive enclosure',
  bracket: 'metal drive mounting bracket',
  gpu: 'graphics card',
  flash: 'USB flash drive',
  memoryCard: 'tiny microSD memory card, a small flat rectangular piece of black plastic',
  cardReader: 'USB memory card reader',
  pcCase: 'desktop PC tower case',
  psu: 'ATX computer power supply unit',
  charger: 'power adapter charger',
  keyboard: 'computer keyboard',
  keyboardMouse: 'computer keyboard and mouse set',
  mouse: 'computer mouse with cable',
  wirelessMouse: 'wireless computer mouse',
  monitor: 'computer monitor',
  monitorArm: 'monitor mounting arm',
  usbLan: 'USB to Ethernet adapter',
  networkCard: 'PCIe network card',
  switchBox: 'desktop network switch',
  router: 'wireless router with antennas',
  wifiUsb: 'USB Wi-Fi adapter',
  connector: 'RJ45 network connector',
  patchCord: 'Ethernet patch cable',
  cableBox: 'large cardboard pull box with a coil of gray network cable coming out of it',
  socket: 'wall network socket',
  organizer: '19 inch 1U rack panel with a row of metal D-rings for holding cables',
  patchPanel: 'network patch panel',
  grounding: 'grounding wire kit',
  key: 'small steel wrench spanner tool',
  cabinet: '19 inch wall mounted network server rack cabinet, a metal box with a glass front door',
  shelf: 'server rack shelf',
}

const colors: Record<string, string> = {
  'Чёрный': 'black',
  'Белый': 'white',
  'Серый': 'gray',
  'Красный': 'red',
  'Оранжевый': 'orange',
  'Жёлтый': 'yellow',
  'Зелёный': 'green',
  'Синий': 'blue',
  'Розовый': 'pink',
}

// У товаров из прайса отдельного поля с цветом нет, но иногда он есть в названии.
const nameColors: [RegExp, string][] = [
  [/красн/i, 'red'],
  [/оранж|orange/i, 'orange'],
  [/син(ий|яя)|blue/i, 'blue'],
  [/бел(ый|ая)|white/i, 'white'],
  [/сер(ый|ая)|gray/i, 'gray'],
  [/черн|чёрн|black/i, 'black'],
]

// Подробности, которые меняют внешний вид.
function details(name: string) {
  if (/sodimm/i.test(name)) return ', small SO-DIMM for laptops'
  // У роутеров в названии есть число антенн и портов LAN: просим именно столько.
  const antennas = name.match(/(\d+)\s+(?:фиксированн\S*\s+)?(?:всенаправленн\S*\s+)?(?:\d+\s*дБи\s+)?антенн/i)
  const lan = name.match(/(\d+)\s+порт\S*\s+LAN/i)
  if (antennas || lan) {
    return `, with ${[antennas && `exactly ${antennas[1]} antennas`, lan && `exactly ${lan[1]} LAN ports`].filter(Boolean).join(' and ')}`
  }
  const ports = name.match(/(\d+)[- ]порт/i)
  return ports && Number(ports[1]) > 1 ? ` with ${ports[1]} ports` : ''
}

// Что рисовать. Если название не распознано, переводим его на английский.
async function subject(ai: AiRunner, { name, category }: Item) {
  const known = productKind(name)
  if (known) return `${kinds[known]}${details(name)}`

  const translated = await translate(ai, name.slice(0, 200))
  const hint = categoryKind(category)
  return `${translated}${hint ? ` (${kinds[hint]})` : ''}`
}

async function translate(ai: AiRunner, text: string) {
  const { translated_text } = (await ai.run('@cf/meta/m2m100-1.2b', {
    text,
    source_lang: 'ru',
    target_lang: 'en',
  })) as { translated_text?: string }
  return translated_text ?? text
}

export async function generatePhoto(ai: AiRunner, item: Item) {
  const color = colors[item.color ?? ''] ?? nameColors.find(([pattern]) => pattern.test(item.name))?.[1]
  const what = await subject(ai, item)
  const description = item.description?.trim()
  const extra = description ? await translate(ai, description.slice(0, 400)) : ''
  const prompt = [
    `Close-up product photo for an online computer store: one big ${color ? `${color} ` : ''}${what}.`,
    color ? `The object itself is ${color}.` : '',
    extra ? `Details: ${extra}` : '',
    'The whole object is visible, nothing cut off, centered and taking up most of the frame, plain light gray background, soft studio lighting, realistic.',
    'No text, no logos, no watermark, no people.',
  ].join(' ')

  const { image } = (await ai.run(IMAGE_MODEL, { prompt, steps: 4 })) as { image?: string }
  if (!image) throw new Error('модель не вернула картинку')
  return Uint8Array.from(atob(image), (c) => c.charCodeAt(0))
}

// Редактирует присланное фото: меняет фон и свет, сам товар оставляет. Модель принимает фото меньше 512×512.
const EDIT_MODEL = '@cf/black-forest-labs/flux-2-klein-4b'

export async function improvePhoto(ai: AiRunner, photo: Blob, seed = Math.floor(Math.random() * 2 ** 31)) {
  const form = new FormData()
  form.append(
    'prompt',
    'Cut out the main product from image 0 and show it alone as a studio catalog photo. ' +
      'Remove every other object: furniture, desk, table, cups, paper, loose cables, hands, clutter and shadows of them. ' +
      'The background is completely empty, seamless, plain light gray. Soft even studio lighting. ' +
      'The product itself stays exactly the same: same shape, proportions, colors, buttons, ports, labels and viewing angle. ' +
      'A cable that is attached to the product is part of it: keep it.',
  )
  form.append('input_image_0', photo, 'photo.jpg')
  form.append('width', '512')
  form.append('height', '512')
  form.append('seed', String(seed))

  // Так FormData превращается в поток и заголовок с границей частей.
  const encoded = new Response(form)
  const { image } = (await ai.run(EDIT_MODEL, {
    multipart: { body: encoded.body, contentType: encoded.headers.get('content-type') },
  })) as { image?: string }
  if (!image) throw new Error('модель не вернула картинку')
  return Uint8Array.from(atob(image), (c) => c.charCodeAt(0))
}

// Собственный фильтр нейросети (ошибка 3030) иногда срабатывает на безобидных фото. С другим «зерном» результат другой,
// поэтому пробуем до трёх раз, прежде чем сдаться.
export async function improvePhotoRetrying(ai: AiRunner, photo: Blob) {
  let last: unknown
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await improvePhoto(ai, photo)
    } catch (error) {
      last = error
      if (!String(error).includes('3030')) throw error
    }
  }
  throw last
}
