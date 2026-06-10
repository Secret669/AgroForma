import { useParams } from 'react-router-dom'

export function LegalPage() {
  const { page } = useParams<{ page: string }>()
  return (
    <div className="max-w-2xl mx-auto px-6 py-8">
      <h1 className="text-2xl font-semibold mb-4">Правова інформація</h1>
      <p className="text-neutral-500">Сторінка: {page}</p>
    </div>
  )
}
