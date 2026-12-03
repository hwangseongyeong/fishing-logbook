export interface LatLng {
  lat: number
  lng: number
}

/** 지도 화면 영역 (남서 · 북동 모서리) */
export interface Bounds {
  sw: LatLng
  ne: LatLng
}

/** 좌표가 화면 영역 안에 있는지. 날짜변경선은 다루지 않음(한국 연안 대상) */
export function inBounds(p: LatLng, b: Bounds): boolean {
  return p.lat >= b.sw.lat && p.lat <= b.ne.lat && p.lng >= b.sw.lng && p.lng <= b.ne.lng
}

/** 두 좌표 사이 거리(km), Haversine */
export function distanceKm(a: LatLng, b: LatLng): number {
  const R = 6371
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function formatKm(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)}m` : `${km.toFixed(km < 10 ? 1 : 0)}km`
}

/** 현재 위치 (Promise). https 또는 localhost 에서만 동작 */
export function getCurrentPosition(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('이 브라우저는 위치를 지원하지 않아요'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      (err) =>
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? '위치 권한이 거부됐어요 (https 또는 localhost에서만 동작)'
              : '위치를 가져오지 못했어요',
          ),
        ),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    )
  })
}
