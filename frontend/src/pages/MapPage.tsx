import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import KakaoMap, { type MapMarker } from '../components/KakaoMap'
import { hasKakaoKey } from '../lib/kakao'
import { distanceKm, formatKm, getCurrentPosition, inBounds, type Bounds, type LatLng } from '../lib/geo'

type Mode = 'trips' | 'spots'

/** 위치를 모를 때: 한반도 남부가 다 보이게 */
const KOREA: LatLng = { lat: 35.9, lng: 127.8 }
const KOREA_LEVEL = 13
const MY_LEVEL = 8
const MAX_RADIUS_KM = 100

const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d

export default function MapPage() {
  const [mapFailed, setMapFailed] = useState(false)
  /** 지도가 실제로 화면 기준점을 정하는지. 아니면 내 위치 + 반경 칩으로 목록만 */
  const withMap = hasKakaoKey() && !mapFailed
  const [mode, setMode] = useState<Mode>('trips')
  /**
   * center·radiusKm: 서버 조회 기준 (지도일 땐 화면 모서리까지 덮는 반경).
   * bounds: 지도에 실제로 보이는 영역. 목록·마커는 이 안의 것만 보여서 "목록엔 있는데 지도엔 없는" 항목이 없게 한다.
   * 지도 없이 목록만 볼 땐 null → 반경으로 거른다.
   */
  const [view, setView] = useState<{ center: LatLng; radiusKm: number; bounds: Bounds | null }>({
    center: KOREA,
    radiusKm: 20,
    bounds: null,
  })
  const [myLocation, setMyLocation] = useState<LatLng | null>(null)
  const [locError, setLocError] = useState<string | null>(null)
  const [focus, setFocus] = useState<(LatLng & { seq: number; level?: number }) | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const locate = useCallback(() => {
    setLocError(null)
    getCurrentPosition()
      .then((pos) => {
        setMyLocation(pos)
        setFocus((f) => ({ ...pos, level: MY_LEVEL, seq: (f?.seq ?? 0) + 1 }))
        // 지도 없이 목록만 볼 때는 지도 이동 이벤트가 없으니 직접 기준점을 바꾼다
        if (!withMap) setView((v) => ({ ...v, center: pos }))
      })
      .catch((e: Error) => setLocError(e.message))
  }, [withMap])

  useEffect(() => {
    locate()
  }, [locate])

  const onViewChange = useCallback((center: LatLng, radiusKm: number, bounds: Bounds) => {
    setView({ center, radiusKm: Math.min(MAX_RADIUS_KM, Math.max(1, radiusKm)), bounds })
  }, [])

  // 화면 이동마다 과하게 다시 부르지 않도록 기준점을 반올림해 쿼리 키로 사용 (~100m, 0.5km)
  const qLat = round(view.center.lat, 3)
  const qLng = round(view.center.lng, 3)
  const qRadius = Math.ceil(view.radiusKm * 2) / 2

  const nearby = useQuery({
    queryKey: ['map', 'nearby', qLat, qLng, qRadius],
    queryFn: () => api.nearby(qLat, qLng, qRadius),
    enabled: mode === 'trips',
    placeholderData: keepPreviousData,
  })
  const spots = useQuery({ queryKey: ['spots'], queryFn: api.spots, enabled: mode === 'spots' })
  // 내 조행이면 상세로 이동 가능 (/api/trips/{id} 는 본인 것만 조회됨)
  const myTrips = useQuery({ queryKey: ['trips', 'me'], queryFn: api.myTrips })
  const myTripIds = useMemo(() => new Set(myTrips.data?.map((t) => t.id)), [myTrips.data])

  const isVisible = useCallback(
    (p: LatLng, km: number) => (view.bounds ? inBounds(p, view.bounds) : km <= view.radiusKm),
    [view.bounds, view.radiusKm],
  )

  const visibleTrips = useMemo(
    () => (nearby.data ?? []).filter((p) => isVisible({ lat: p.latitude, lng: p.longitude }, p.distanceKm)),
    [nearby.data, isVisible],
  )

  const visibleSpots = useMemo(
    () =>
      (spots.data ?? [])
        .map((s) => ({ ...s, distanceKm: distanceKm(view.center, { lat: s.latitude, lng: s.longitude }) }))
        .filter((s) => isVisible({ lat: s.latitude, lng: s.longitude }, s.distanceKm))
        .sort((a, b) => a.distanceKm - b.distanceKm),
    [spots.data, view.center, isVisible],
  )

  const markers: MapMarker[] = useMemo(
    () =>
      mode === 'trips'
        ? visibleTrips.map((p) => ({
            id: `t${p.tripId}`,
            lat: p.latitude,
            lng: p.longitude,
            label: p.topSpecies[0] ? `${p.topSpecies[0]}${p.totalCatchCount > 1 ? ` ${p.totalCatchCount}` : ''}` : '🎣',
            variant: 'trip' as const,
          }))
        : visibleSpots.map((s) => ({
            id: spotId(s),
            lat: s.latitude,
            lng: s.longitude,
            label: String(s.tripCount),
            variant: 'spot' as const,
            weight: s.tripCount,
          })),
    [mode, visibleTrips, visibleSpots],
  )

  const switchMode = (m: Mode) => {
    setMode(m)
    setSelectedId(null)
  }

  const select = (id: string, at: LatLng) => {
    setSelectedId(id)
    setFocus((f) => ({ ...at, seq: (f?.seq ?? 0) + 1 }))
  }

  const loading = mode === 'trips' ? nearby.isFetching : spots.isFetching
  const error = mode === 'trips' ? nearby.error : spots.error
  const count = mode === 'trips' ? visibleTrips.length : visibleSpots.length

  return (
    <div className="-mx-4 -mt-4">
      {/* 지도 */}
      <div className="relative h-[50dvh] bg-slate-100">
        {hasKakaoKey() ? (
          <KakaoMap
            initialCenter={KOREA}
            initialLevel={KOREA_LEVEL}
            markers={markers}
            selectedId={selectedId}
            myLocation={myLocation}
            focus={focus}
            onViewChange={onViewChange}
            onMarkerClick={(id) => setSelectedId(id)}
            onError={() => {
              setMapFailed(true)
              setView((v) => ({ center: myLocation ?? v.center, radiusKm: 20, bounds: null }))
            }}
          />
        ) : (
          <NoKeyNotice />
        )}

        <div className="absolute left-3 top-3 z-10 grid grid-cols-2 rounded-lg bg-white/95 p-1 text-sm shadow">
          {(['trips', 'spots'] as const).map((m) => (
            <button key={m} type="button" onClick={() => switchMode(m)}
              className={`rounded-md px-3 py-1.5 ${mode === m ? 'bg-sea-700 font-semibold text-white' : 'text-slate-600'}`}>
              {m === 'trips' ? '조행' : '포인트 조황'}
            </button>
          ))}
        </div>
        <button type="button" onClick={locate} aria-label="내 위치로"
          className="absolute bottom-3 right-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white text-xl shadow-md active:bg-slate-100">
          📍
        </button>
      </div>

      {/* 목록 */}
      <div className="space-y-3 px-4 py-4">
        <div className="flex items-baseline justify-between text-sm">
          <span className="text-slate-500">
            {withMap ? '지도 화면 안' : `${myLocation ? '내 위치' : '기본 위치'} 반경 ${formatKm(view.radiusKm)}`}
            {' · '}
            {mode === 'trips' ? `공개 조행 ${count}건` : `포인트 ${count}곳`}
          </span>
          {loading && <span className="text-xs text-slate-400">불러오는 중…</span>}
        </div>
        {!withMap && (
          <div className="flex gap-2">
            {[5, 20, 50, 100].map((r) => (
              <button key={r} type="button" onClick={() => setView((v) => ({ ...v, radiusKm: r }))}
                className={`rounded-full border px-3 py-1 text-sm ${view.radiusKm === r ? 'border-sea-700 bg-sea-50 font-semibold text-sea-700' : 'border-slate-300 text-slate-600'}`}>
                {r}km
              </button>
            ))}
          </div>
        )}
        {locError && <p className="text-sm text-amber-700">{locError}</p>}
        {error && <p className="text-sm text-red-600">{error.message}</p>}

        {!loading && count === 0 && !error && (
          <p className="py-8 text-center text-sm text-slate-500">
            이 범위에 공개된 {mode === 'trips' ? '조행' : '포인트'}이 없어요.
            <br />
            {withMap ? '지도를 축소하거나 옮겨 보세요.' : '반경을 넓혀 보세요.'}
          </p>
        )}

        <ul className="space-y-2">
          {mode === 'trips'
            ? visibleTrips.map((p) => {
                const id = `t${p.tripId}`
                return (
                  <li key={id}>
                    <button type="button" onClick={() => select(id, { lat: p.latitude, lng: p.longitude })}
                      className={`card w-full text-left ${selectedId === id ? 'ring-2 ring-orange-400' : ''}`}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-semibold">{p.title}</span>
                        <span className="shrink-0 text-sm text-slate-500">{formatKm(p.distanceKm)}</span>
                      </div>
                      <p className="text-sm text-slate-500">
                        {p.placeName ?? '장소 미기재'} · {p.totalCatchCount}마리
                        {p.topSpecies.length > 0 && ` · ${p.topSpecies.join(', ')}`}
                      </p>
                      {myTripIds.has(p.tripId) && (
                        <Link to={`/trips/${p.tripId}`} onClick={(e) => e.stopPropagation()}
                          className="mt-1 inline-block text-sm font-semibold text-sea-700">
                          내 조행 보기 →
                        </Link>
                      )}
                    </button>
                  </li>
                )
              })
            : visibleSpots.map((s) => {
                const id = spotId(s)
                return (
                  <li key={id}>
                    <button type="button" onClick={() => select(id, { lat: s.latitude, lng: s.longitude })}
                      className={`card w-full text-left ${selectedId === id ? 'ring-2 ring-orange-400' : ''}`}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-semibold">{s.placeName ?? '이름 없는 포인트'}</span>
                        <span className="shrink-0 text-sm text-slate-500">{formatKm(s.distanceKm)}</span>
                      </div>
                      <p className="text-sm text-slate-500">
                        조행 {s.tripCount}회 · {s.totalCatchCount}마리
                      </p>
                      {s.topSpecies.length > 0 ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {s.topSpecies.map((t) => (
                            <span key={t.species} className="rounded-full bg-sea-50 px-2.5 py-0.5 text-sm text-sea-700">
                              {t.species} {t.count}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-slate-400">조과 기록 없음</p>
                      )}
                    </button>
                  </li>
                )
              })}
        </ul>
      </div>
    </div>
  )
}

const spotId = (s: { latitude: number; longitude: number }) => `s${s.latitude},${s.longitude}`

function NoKeyNotice() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-sm text-slate-600">
      <span className="text-3xl">🗺️</span>
      <p className="font-semibold">카카오맵 키가 없어 지도를 표시하지 않아요</p>
      <p className="text-xs text-slate-500">
        <code>frontend/.env.local</code>에 <code>VITE_KAKAO_MAP_KEY=…</code>를 넣고 개발 서버를 다시 시작하세요.
        <br />아래 목록은 키 없이도 동작해요.
      </p>
    </div>
  )
}
