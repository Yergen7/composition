import { Link, useParams } from 'react-router'

// Страница одного товара (/product/:id). Пока на ней только его id.
export function ProductView() {
  const { id } = useParams()

  return (
    <main className="flex flex-col gap-4 p-4 md:p-6">
      <Link to="/" className="self-start underline">
        ← Все товары
      </Link>
      <h1 className="font-heading text-5xl font-semibold break-all">{id}</h1>
    </main>
  )
}
