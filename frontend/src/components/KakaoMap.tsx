import { useEffect, useRef, useState } from 'react'
import { loadKakaoMaps, type KakaoMaps, type KCustomOverlay, type KMap } from '../lib/kakao'
import { distanceKm, type Bounds, type LatLng } from '../lib/geo'

export interface MapMarker {
  id: string
  lat: number
  lng: number
  /** 핀에 보일 짧은 글자 (어종, 조행 수 등) */
  label: string
  variant: 'trip' | 'spot'
  /** spot 원 크기 가중치 (조행 수) */
  weight?: number
}

interface Props {
  initialCenter: LatLng
  initialLevel: number
  markers: MapMarker[]
  selectedId: string | null
  myLocation: LatLng | null
  /** 바깥에서 지도를 옮기고 싶을 때 (seq 가 바뀌면 panTo) */
  focus: (LatLng & { seq: number; level?: number }) | null
  /** 지도 이동이 끝날 때마다: 중심, 화면을 덮는 반경(km, 조회용), 실제 화면 영역(표시 필터용) */
  onViewChange: (center: LatLng, radiusKm: number, bounds: Bounds) => void
  onMarkerClick: (id: string) => void
  /** SDK 로드 실패(키·도메인 미등록 등) */
  onError?: (message: string) => void
}

export default function KakaoMap(props: Props) {
  const { initialCenter, initialLevel, markers, selectedId, myLocation, focus, onViewChange, onMarkerClick, onError } = props
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<{ k: KakaoMaps; map: KMap } | null>(null)
  const overlaysRef = useRef<KCustomOverlay[]>([])
  const myOverlayRef = useRef<KCustomOverlay | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 콜백은 최신 것을 쓰되, 지도는 한 번만 만든다
  const cbRef = useRef({ onViewChange, onMarkerClick, onError })
  cbRef.current = { onViewChange, onMarkerClick, onError }
  const initRef = useRef({ initialCenter, initialLevel })

  // 1) 지도 생성
  useEffect(() => {
    let cancelled = false
    let resizeObserver: ResizeObserver | null = null
    loadKakaoMaps()
      .then((k) => {
        if (cancelled || !containerRef.current) return
        const { initialCenter: c, initialLevel: level } = initRef.current
        const map = new k.Map(containerRef.current, { center: new k.LatLng(c.lat, c.lng), level })
        mapRef.current = { k, map }

        const emitView = () => {
          const center = map.getCenter()
          const b = map.getBounds()
          const sw = { lat: b.getSouthWest().getLat(), lng: b.getSouthWest().getLng() }
          const ne = { lat: b.getNorthEast().getLat(), lng: b.getNorthEast().getLng() }
          const ctr = { lat: center.getLat(), lng: center.getLng() }
          cbRef.current.onViewChange(ctr, distanceKm(ctr, ne), { sw, ne })
        }
        k.event.addListener(map, 'idle', emitView)

        // 카카오맵은 생성 시점의 컨테이너 크기를 기억한다. 레이아웃이 늦게 잡히거나
        // 화면 크기가 바뀌면 일부 영역만 타일이 그려지므로, 크기 변화마다 relayout.
        const container = containerRef.current
        let last = ''
        resizeObserver = new ResizeObserver(() => {
          const size = `${container.clientWidth}x${container.clientHeight}`
          if (size === last || container.clientWidth === 0) return
          last = size
          const center = map.getCenter()
          map.relayout()
          map.setCenter(center)
        })
        resizeObserver.observe(container)

        setReady(true)
        emitView()
      })
      .catch((e: Error) => {
        if (cancelled) return
        setError(e.message)
        cbRef.current.onError?.(e.message)
      })
    return () => {
      cancelled = true
      resizeObserver?.disconnect()
    }
  }, [])

  // 2) 마커 갱신
  useEffect(() => {
    const m = mapRef.current
    if (!ready || !m) return
    overlaysRef.current.forEach((o) => o.setMap(null))
    const maxWeight = Math.max(1, ...markers.map((x) => x.weight ?? 1))
    overlaysRef.current = markers.map((mk) => {
      const el = document.createElement('button')
      el.type = 'button'
      el.textContent = mk.label
      el.setAttribute('aria-label', mk.label)
      el.className = markerClass(mk, mk.id === selectedId)
      if (mk.variant === 'spot') {
        const size = 32 + Math.round(24 * Math.sqrt((mk.weight ?? 1) / maxWeight))
        el.style.width = el.style.height = `${size}px`
      }
      el.addEventListener('click', (e) => {
        e.stopPropagation()
        cbRef.current.onMarkerClick(mk.id)
      })
      const overlay = new m.k.CustomOverlay({
        position: new m.k.LatLng(mk.lat, mk.lng),
        content: el,
        xAnchor: 0.5,
        yAnchor: mk.variant === 'trip' ? 1 : 0.5,
        zIndex: mk.id === selectedId ? 10 : 1,
        clickable: true,
      })
      overlay.setMap(m.map)
      return overlay
    })
  }, [ready, markers, selectedId])

  // 3) 내 위치 점
  useEffect(() => {
    const m = mapRef.current
    if (!ready || !m) return
    myOverlayRef.current?.setMap(null)
    myOverlayRef.current = null
    if (!myLocation) return
    const dot = document.createElement('div')
    dot.className = 'h-4 w-4 rounded-full border-2 border-white bg-blue-500 shadow ring-4 ring-blue-500/25'
    const o = new m.k.CustomOverlay({ position: new m.k.LatLng(myLocation.lat, myLocation.lng), content: dot, zIndex: 5 })
    o.setMap(m.map)
    myOverlayRef.current = o
  }, [ready, myLocation])

  // 4) 바깥 요청으로 이동
  useEffect(() => {
    const m = mapRef.current
    if (!ready || !m || !focus) return
    const target = new m.k.LatLng(focus.lat, focus.lng)
    if (focus.level != null && focus.level !== m.map.getLevel()) {
      // 확대 단계가 바뀌는 먼 이동(전국 → 내 위치)은 애니메이션 없이: 전환 중 타일이 흐리게 남는 문제 방지
      m.map.setLevel(focus.level, { animate: false })
      m.map.setCenter(target)
    } else {
      m.map.panTo(target)
    }
  }, [ready, focus])

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 bg-slate-100 px-6 text-center text-sm">
        <span className="text-3xl">🗺️</span>
        <p className="font-semibold text-red-600">{error}</p>
        <p className="text-xs text-slate-500">
          카카오 개발자 콘솔 → 플랫폼 → Web 에 <code>{window.location.origin}</code> 등록 여부를 확인하세요.
          <br />아래 목록은 지도 없이도 동작해요.
        </p>
      </div>
    )
  }
  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100 text-sm text-slate-500">
          지도 불러오는 중…
        </div>
      )}
    </div>
  )
}

function markerClass(mk: MapMarker, selected: boolean): string {
  if (mk.variant === 'spot') {
    return [
      'flex items-center justify-center rounded-full border-2 border-white text-sm font-bold text-white shadow-md',
      selected ? 'bg-orange-500' : 'bg-sea-700/85',
    ].join(' ')
  }
  return [
    'relative -translate-y-1 whitespace-nowrap rounded-full border-2 border-white px-2.5 py-1 text-xs font-semibold shadow-md',
    "after:absolute after:left-1/2 after:top-full after:-translate-x-1/2 after:border-x-[6px] after:border-t-[7px] after:border-x-transparent after:content-['']",
    selected
      ? 'bg-orange-500 text-white after:border-t-orange-500'
      : 'bg-white text-sea-700 after:border-t-white',
  ].join(' ')
}
