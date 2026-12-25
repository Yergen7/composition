// Разбор формы из редактора: поле data (JSON) и, если есть, файлы image и original (исходное фото).

export type Upload = { bytes: ArrayBuffer; type: string }

const MAX_IMAGE = 2 * 1024 * 1024

// Тип картинки узнаём по первым байтам: тому, что прислал браузер, не верим.
export function imageType(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png'
  const text = (from: number) => String.fromCharCode(...bytes.slice(from, from + 4))
  if (text(0) === 'RIFF' && text(8) === 'WEBP') return 'image/webp'
  return null
}

const fail = (errors: Record<string, string>, status = 400) => Response.json({ errors }, { status })

// Достаёт из формы один файл-картинку. null — файла нет, Response — файл плохой.
async function readImage(form: FormData, field: string): Promise<Upload | Response | null> {
  const file = form.get(field) as File | string | null
  if (!file || typeof file === 'string') return null
  if (file.size > MAX_IMAGE) return fail({ image: 'Картинка слишком большая: не больше 2 МБ' }, 413)

  const bytes = await file.arrayBuffer()
  const type = imageType(new Uint8Array(bytes, 0, Math.min(12, bytes.byteLength)))
  // SVG не принимаем: в нём может быть скрипт.
  if (!type) return fail({ image: 'Нужна картинка JPEG, PNG или WebP' })
  return { bytes, type }
}

export async function readUpload(request: Request) {
  if (Number(request.headers.get('Content-Length')) > 2 * MAX_IMAGE + 64 * 1024) {
    return fail({ image: 'Картинка слишком большая: не больше 2 МБ' }, 413)
  }

  const form = await request.formData().catch(() => null)
  let data: Record<string, unknown> | null = null
  try {
    const parsed: unknown = JSON.parse(String(form?.get('data')))
    if (parsed && typeof parsed === 'object') data = parsed as Record<string, unknown>
  } catch {
    // ниже вернём ошибку
  }
  if (!form || !data) return Response.json({ error: 'Нужна форма с полем data' }, { status: 400 })

  const image = await readImage(form, 'image')
  if (image instanceof Response) return image
  const original = await readImage(form, 'original')
  if (original instanceof Response) return original

  return { data, image, original }
}
