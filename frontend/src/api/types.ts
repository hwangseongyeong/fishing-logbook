// 백엔드 DTO(Kotlin)와 1:1 대응

export type Visibility = 'PUBLIC' | 'PRIVATE'

export interface TokenResponse {
  token: string
  userId: number
  nickname: string
}

export interface CatchDto {
  species: string
  count: number
  lengthCm?: number | null
  weightKg?: number | null
  photoUrl?: string | null
}

/** LocalDateTime → "YYYY-MM-DDTHH:mm:ss" (타임존 없음) */
export interface TripRequest {
  title: string
  fishedAt: string
  placeName?: string | null
  latitude?: number | null
  longitude?: number | null
  weather?: string | null
  waterTemp?: number | null
  tideInfo?: string | null
  memo?: string | null
  visibility: Visibility
  gears: string[]
  catches: CatchDto[]
}

export interface TripResponse {
  id: number
  title: string
  fishedAt: string
  placeName: string | null
  latitude: number | null
  longitude: number | null
  weather: string | null
  waterTemp: number | null
  tideInfo: string | null
  windSpeedMs: number | null
  windDirectionDeg: number | null
  windDirectionText: string | null
  windGustMs: number | null
  waveHeightM: number | null
  memo: string | null
  visibility: Visibility
  gears: string[]
  catches: CatchDto[]
  totalCatchCount: number
}

export interface StatsResponse {
  totalTrips: number
  bySpecies: { species: string; total: number }[]
}

/** /api/map/nearby — 반경 안 공개 조행 (거리순) */
export interface NearbyPoint {
  tripId: number
  title: string
  placeName: string | null
  latitude: number
  longitude: number
  distanceKm: number
  topSpecies: string[]
  totalCatchCount: number
}

/** /api/spots — 약 1km 격자로 묶은 포인트별 조황 */
export interface SpotSummary {
  latitude: number
  longitude: number
  /** 이 포인트에서 가장 많이 쓰인 장소명 */
  placeName: string | null
  tripCount: number
  totalCatchCount: number
  topSpecies: { species: string; count: number }[]
}
