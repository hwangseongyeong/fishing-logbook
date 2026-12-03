/**
 * 카카오맵 JS SDK 로더 + 이 앱에서 쓰는 만큼의 최소 타입.
 * 키: VITE_KAKAO_MAP_KEY (frontend/.env.local). 카카오 개발자 콘솔의 Web 플랫폼에 도메인 등록 필요.
 */

export interface KLatLng {
  getLat(): number
  getLng(): number
}
export interface KLatLngBounds {
  getSouthWest(): KLatLng
  getNorthEast(): KLatLng
}
export interface KMap {
  getCenter(): KLatLng
  getBounds(): KLatLngBounds
  getLevel(): number
  setLevel(level: number, opts?: { animate?: boolean }): void
  setCenter(latlng: KLatLng): void
  panTo(latlng: KLatLng): void
  relayout(): void
}
export interface KCustomOverlay {
  setMap(map: KMap | null): void
  setZIndex(z: number): void
}
export interface KakaoMaps {
  load(cb: () => void): void
  LatLng: new (lat: number, lng: number) => KLatLng
  Map: new (container: HTMLElement, opts: { center: KLatLng; level: number }) => KMap
  CustomOverlay: new (opts: {
    position: KLatLng
    content: HTMLElement | string
    xAnchor?: number
    yAnchor?: number
    zIndex?: number
    clickable?: boolean
  }) => KCustomOverlay
  event: {
    addListener(target: unknown, type: string, handler: () => void): void
  }
}

declare global {
  interface Window {
    kakao?: { maps: KakaoMaps }
  }
}

const KEY = import.meta.env.VITE_KAKAO_MAP_KEY?.trim()

export const hasKakaoKey = () => !!KEY

let loading: Promise<KakaoMaps> | null = null

export function loadKakaoMaps(): Promise<KakaoMaps> {
  if (!KEY) return Promise.reject(new Error('카카오맵 키가 설정되지 않았어요'))
  if (window.kakao?.maps?.LatLng) return Promise.resolve(window.kakao.maps)
  loading ??= new Promise<KakaoMaps>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(KEY)}&autoload=false`
    script.async = true
    script.onload = () => {
      const maps = window.kakao?.maps
      if (!maps) {
        loading = null
        reject(new Error('카카오맵 SDK 초기화 실패 (키·도메인 등록을 확인하세요)'))
        return
      }
      maps.load(() => resolve(maps))
    }
    script.onerror = () => {
      loading = null
      script.remove()
      reject(new Error('카카오맵 SDK를 불러오지 못했어요 (키·도메인 등록·네트워크 확인)'))
    }
    document.head.appendChild(script)
  })
  return loading
}
