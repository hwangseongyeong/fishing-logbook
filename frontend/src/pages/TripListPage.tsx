import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import { formatFishedAt } from '../lib/format'

export default function TripListPage() {
  const trips = useQuery({ queryKey: ['trips', 'me'], queryFn: api.myTrips })
  const stats = useQuery({ queryKey: ['stats', 'me'], queryFn: api.myStats })

  return (
    <div className="space-y-4">
      {stats.data && (
        <section className="card">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-slate-500">총 출조</span>
            <span className="text-2xl font-bold text-sea-700">{stats.data.totalTrips}회</span>
          </div>
          {stats.data.bySpecies.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {stats.data.bySpecies.map((s) => (
                <span key={s.species} className="rounded-full bg-sea-50 px-3 py-1 text-sm text-sea-700">
                  {s.species} {s.total}
                </span>
              ))}
            </div>
          )}
        </section>
      )}

      {trips.isPending && <p className="py-10 text-center text-slate-500">불러오는 중…</p>}
      {trips.isError && <p className="py-10 text-center text-red-600">{trips.error.message}</p>}

      {trips.data?.length === 0 && (
        <div className="py-16 text-center">
          <p className="text-slate-500">아직 기록한 조행이 없어요</p>
          <Link to="/trips/new" className="mt-4 inline-block rounded-lg bg-sea-700 px-5 py-2.5 font-semibold text-white">
            첫 조행 기록하기
          </Link>
        </div>
      )}

      <ul className="space-y-3">
        {trips.data?.map((t) => {
          const thumb = t.catches.find((c) => c.photoUrl)?.photoUrl
          return (
            <li key={t.id}>
              <Link to={`/trips/${t.id}`} className="card flex gap-3 active:bg-slate-50">
                {thumb ? (
                  <img src={thumb} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-sea-50 text-2xl">🎣</div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate font-semibold">{t.title}</h2>
                    {t.visibility === 'PUBLIC' && (
                      <span className="shrink-0 rounded bg-emerald-50 px-1.5 text-xs text-emerald-700">공개</span>
                    )}
                  </div>
                  <p className="text-sm text-slate-500">
                    {formatFishedAt(t.fishedAt)}
                    {t.placeName && ` · ${t.placeName}`}
                  </p>
                  <p className="mt-1 truncate text-sm">
                    {t.catches.length > 0
                      ? t.catches.map((c) => `${c.species} ${c.count}`).join(', ')
                      : <span className="text-slate-400">조과 없음</span>}
                  </p>
                </div>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
