import { apiError } from '@/hooks/use-inventory'

// Просит Worker сделать картинку нейросетью (улучшить фото или нарисовать). Ничего не сохраняет.
export async function requestPreview(data: object, image?: Blob) {
  const form = new FormData()
  form.append('data', JSON.stringify(data))
  if (image) form.append('image', image, 'image')
  const res = await fetch('/api/images/preview', { method: 'POST', body: form })
  if (!res.ok) throw await apiError(res)
  return res.blob()
}
