import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-4">
      <h1 className="text-h1 text-agro-primary font-bold">404</h1>
      <p className="text-neutral-600">Сторінку не знайдено</p>
      <Link to="/" className="text-agro-primary underline hover:no-underline">
        На головну
      </Link>
    </div>
  )
}
