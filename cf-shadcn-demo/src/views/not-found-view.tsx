import { Link } from 'react-router'

export function NotFoundView() {
  return (
    <main className="flex flex-col gap-4 p-4 md:p-6">
      <h1 className="font-heading text-2xl font-semibold">Страница не найдена</h1>
      <Link to="/" className="self-start underline">
        ← Все товары
      </Link>
    </main>
  )
}
