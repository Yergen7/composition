// Каталог Icecat: фото товаров от самих производителей. Ищем по марке и коду модели, поэтому похожий товар сюда не попадёт.
import { mentions, type Candidate } from '../shared/image-search.ts'

const API = 'https://live.icecat.biz/api'
const LICENSE_URL = 'https://iceclog.com/open-content-license/'
const LIMIT = 10_000
const MAX_FILE = 2 * 1024 * 1024
const SHOWN = 5

/** Картинки Icecat лежат только здесь: другие адреса из ответа не берём. */
export const isIcecatImage = (url: URL) =>
  url.protocol === 'https:' && url.hostname === 'images.icecat.biz' && url.pathname.startsWith('/img/')

type Reply = {
  Code?: number
  Message?: string
  data?: {
    GeneralInfo?: { IcecatId?: number; Title?: string; Brand?: string; BrandPartCode?: string; ProductName?: string }
    Image?: { HighPic?: string; HighPicSize?: string; Pic500x500?: string }
    Gallery?: { Pic?: string; Size?: string; Pic500x500?: string; IsMain?: string; IsPrivate?: string }[]
  }
}

// missing — товара в каталоге нет; closed — есть, но фото отдают только по платной подписке или с разрешения марки.
export type IcecatResult = { status: 'found'; candidates: Omit<Candidate, 'thumbUrl'>[]; urls: string[] } | { status: 'missing' | 'closed' | 'failed' }

const bare = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '')
// В каталоге марка бывает длиннее: «Kingston Technology», «Dahua Technology».
const sameBrand = (found: string, brand: string) => bare(brand) !== '' && (bare(found) === bare(brand) || found.toLowerCase().startsWith(`${brand.toLowerCase()} `))
const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x'

export async function findInIcecat(user: string, brand: string, model: string): Promise<IcecatResult> {
  const url = new URL(API)
  url.search = new URLSearchParams({
    lang: 'EN',
    shopname: user,
    Brand: brand,
    ProductCode: model,
    content: 'generalinfo,image,gallery',
  }).toString()

  const reply = await fetch(url, { signal: AbortSignal.timeout(LIMIT) })
    .then((res) => res.json() as Promise<Reply>)
    .catch(() => null)
  if (reply?.Code === 404) return { status: 'missing' }
  if (reply?.Code === 403) return { status: 'closed' }
  const info = reply?.data?.GeneralInfo
  if (!info?.IcecatId) {
    console.error('Icecat не ответил на запрос', reply?.Message ?? 'нет ответа')
    return { status: 'failed' }
  }

  // Сверяем ответ: марка та же, а наш код есть в коде или названии товара из каталога.
  const code = info.BrandPartCode ?? ''
  if (!sameBrand(info.Brand ?? '', brand) || !mentions(`${code} ${info.ProductName ?? ''}`, model)) return { status: 'missing' }

  // Главная картинка первой, потом остальные ракурсы. Слишком большой файл заменяем уменьшенным.
  const pick = (large?: string, size?: string, medium?: string) => (Number(size) > MAX_FILE ? medium : large || medium)
  const { Image: main, Gallery: gallery = [] } = reply!.data!
  const urls = [
    pick(main?.HighPic, main?.HighPicSize, main?.Pic500x500),
    ...gallery.filter((item) => item.IsPrivate !== '1').map((item) => pick(item.Pic, item.Size, item.Pic500x500)),
  ].filter((address): address is string => !!address && URL.canParse(address) && isIcecatImage(new URL(address)))
  const unique = [...new Set(urls)].slice(0, SHOWN)
  if (!unique.length) return { status: 'missing' }

  const title = (info.Title || `${info.Brand} ${info.ProductName}`).slice(0, 200)
  return {
    status: 'found',
    urls: unique,
    candidates: unique.map((_, index) => ({
      source: 'icecat',
      exact: true,
      year: 0,
      credit: {
        title,
        author: info.Brand!.slice(0, 200),
        license: 'Open Icecat',
        licenseUrl: LICENSE_URL,
        sourceUrl: `https://icecat.biz/en/p/${slug(info.Brand!)}/${slug(code)}/${slug(info.ProductName ?? '')}-${info.IcecatId}.html`.slice(0, 500),
        changed: false,
      },
      score: 10,
      verdict: 'good',
      comment: `${index ? 'Другой ракурс' : 'Главное фото'}: ${title}.`,
    })),
  }
}
