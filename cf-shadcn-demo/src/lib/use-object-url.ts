import { useEffect, useMemo } from 'react'

// Адрес для показа картинки, которая пока есть только в памяти браузера.
export function useObjectUrl(blob: Blob | null) {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob])
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url])
  return url
}
