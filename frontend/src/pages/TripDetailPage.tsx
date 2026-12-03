import { useEffect } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Comments from '../components/Comments'
import LikeButton from '../components/LikeButton'
import { formatFishedAt } from '../lib/format'
import type { TripResponse } from '../api/types'

export default function TripDetailPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const location = useLocation()
  const justCreated = (location.state as { justCreated?: boolean } | null)?.justCreated
  const queryClient = useQueryClient()
  const { auth } = useAuth()

  const trip = useQuery({ queryKey: ['trips', id], queryFn: () => api.trip(id), enabled: Number.isFinite(id) })

  const del = useMutation({
    mutationFn: () => api.deleteTrip(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trips', 'me'] })
      queryClient.invalidateQueries({ queryKey: ['stats', 'me'] })
      navigate('/', { replace: true })
    },
  })

  // 피드의 💬 로 들어오면(#comments) 댓글로 스크롤. 라우터는 해시 스크롤을 해 주지 않음
  const loaded = trip.isSuccess
  useEffect(() => {
    if (loaded && location.hash === '#comments') {
      document.getElementById('comments')?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [loaded, location.hash])

  if (trip.isPending) return <p className="py-10 text-center text-slate-500">불러오는 중…</p>
  if (trip.isError) return <p className="py-10 text-center text-red-600">{trip.error.message}</p>
  const t = trip.data
  const mine = t.authorId === auth?.userId
  const isPublic = t.visibility === 'PUBLIC'

  return (
    <div className="space-y-4">
      {justCreated && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">저장했어요</p>
      )}

      <div>
        {!mine && (
          <Link to={`/users/${t.authorId}`} className="mb-1 inline-block text-sm font-semibold text-sea-700">
            {t.authorNickname}
          </Link>
        )}
        <h2 className="text-xl font-bold">{t.title}</h2>
        <p className="text-sm text-slate-500">
          {formatFishedAt(t.fishedAt)}
          {t.placeName && ` · ${t.placeName}`}
          {mine && <>{' · '}{isPublic ? '공개' : '나만 보기'}</>}
        </p>
        {isPublic && t.social && (
          <div className="mt-2 flex items-center gap-4">
            <LikeButton tripId={t.id} liked={t.social.likedByMe} count={t.social.likeCount} />
            <a href="#comments" className="flex items-center gap-1 text-sm text-slate-500">
              <span className="text-base">💬</span>
              {t.social.commentCount}
            </a>
          </div>
        )}
      </div>

      <EnvironmentCard t={t} />

      <section className="card">
        <h3 className="mb-3 font-semibold">조과 <span className="font-normal text-slate-500">총 {t.totalCatchCount}마리</span></h3>
        {t.catches.length === 0 && <p className="text-sm text-slate-400">기록된 조과가 없어요</p>}
        <ul className="space-y-3">
          {t.catches.map((c, i) => (
            <li key={i} className="flex gap-3">
              {c.photoUrl && <img src={c.photoUrl} alt={c.species} className="h-24 w-24 rounded-lg object-cover" />}
              <div>
                <p className="font-semibold">{c.species} <span className="font-normal">× {c.count}</span></p>
                <p className="text-sm text-slate-500">
                  {[c.lengthCm != null && `${c.lengthCm}cm`, c.weightKg != null && `${c.weightKg}kg`].filter(Boolean).join(' · ')}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {(t.gears.length > 0 || t.memo) && (
        <section className="card space-y-2">
          {t.gears.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {t.gears.map((g) => (
                <span key={g} className="rounded-full bg-slate-100 px-3 py-1 text-sm">{g}</span>
              ))}
            </div>
          )}
          {t.memo && <p className="whitespace-pre-wrap text-sm">{t.memo}</p>}
        </section>
      )}

      {isPublic && <Comments tripId={t.id} />}

      {mine && (
        <button
          onClick={() => {
            if (confirm('이 조행을 삭제할까요?')) del.mutate()
          }}
          disabled={del.isPending}
          className="w-full py-3 text-sm text-red-600"
        >
          삭제
        </button>
      )}
    </div>
  )
}

function EnvironmentCard({ t }: { t: TripResponse }) {
  const items: [string, string | null][] = [
    ['날씨', t.weather],
    ['수온', t.waterTemp != null ? `${t.waterTemp.toFixed(1)}℃` : null],
    ['바람', t.windSpeedMs != null ? `${t.windDirectionText ?? ''} ${t.windSpeedMs.toFixed(1)}m/s`.trim() : null],
    ['돌풍', t.windGustMs != null ? `${t.windGustMs.toFixed(1)}m/s` : null],
    ['파고', t.waveHeightM != null ? `${t.waveHeightM.toFixed(1)}m` : null],
    ['물때', t.tideInfo],
  ]
  const filled = items.filter(([, v]) => v)

  return (
    <section className="card">
      <h3 className="mb-3 font-semibold">바다 상황</h3>
      {filled.length === 0 ? (
        <p className="text-sm text-slate-400">
          {t.latitude == null ? '위치 없이 저장해서 자동으로 채워진 값이 없어요' : '자동으로 채울 수 있는 값이 없었어요'}
        </p>
      ) : (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
          {filled.map(([k, v]) => (
            <div key={k} className={k === '물때' ? 'col-span-2' : ''}>
              <dt className="text-xs text-slate-500">{k}</dt>
              <dd className="text-sm font-medium">{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
