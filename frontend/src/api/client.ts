import type { NearbyPoint, SpotSummary, StatsResponse, TokenResponse, TripRequest, TripResponse } from './types'

const TOKEN_KEY = 'logbook.auth'

export interface StoredAuth {
  token: string
  userId: number
  nickname: string
}

export const authStore = {
  get(): StoredAuth | null {
    try {
      const raw = localStorage.getItem(TOKEN_KEY)
      return raw ? (JSON.parse(raw) as StoredAuth) : null
    } catch {
      return null
    }
  },
  set(auth: StoredAuth) {
    localStorage.setItem(TOKEN_KEY, JSON.stringify(auth))
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY)
  },
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** 401 을 받으면 호출되는 콜백 (AuthProvider 가 등록 → 로그아웃 처리) */
let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  const auth = authStore.get()
  if (auth) headers.set('Authorization', `Bearer ${auth.token}`)
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')

  const res = await fetch(path, { ...init, headers })

  if (res.status === 401) {
    onUnauthorized?.()
    throw new ApiError(401, '로그인이 필요합니다')
  }
  if (!res.ok) {
    let message = `요청 실패 (${res.status})`
    try {
      const body = await res.json()
      if (body?.message) message = body.message
    } catch {
      /* 본문 없음 */
    }
    throw new ApiError(res.status, message)
  }
  if (res.status === 204 || res.headers.get('content-length') === '0') return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

const json = (body: unknown) => JSON.stringify(body)

export const api = {
  signup: (email: string, password: string, nickname: string) =>
    request<TokenResponse>('/api/auth/signup', { method: 'POST', body: json({ email, password, nickname }) }),
  login: (email: string, password: string) =>
    request<TokenResponse>('/api/auth/login', { method: 'POST', body: json({ email, password }) }),

  myTrips: () => request<TripResponse[]>('/api/trips'),
  trip: (id: number) => request<TripResponse>(`/api/trips/${id}`),
  createTrip: (req: TripRequest) => request<TripResponse>('/api/trips', { method: 'POST', body: json(req) }),
  deleteTrip: (id: number) => request<void>(`/api/trips/${id}`, { method: 'DELETE' }),
  myStats: () => request<StatsResponse>('/api/stats/me'),

  nearby: (lat: number, lng: number, radiusKm: number, limit = 200) =>
    request<NearbyPoint[]>(
      `/api/map/nearby?lat=${lat}&lng=${lng}&radiusKm=${radiusKm}&limit=${limit}`,
    ),
  spots: () => request<SpotSummary[]>('/api/spots'),

  upload: (file: Blob, filename: string) => {
    const form = new FormData()
    form.append('file', file, filename)
    return request<{ url: string }>('/api/uploads', { method: 'POST', body: form })
  },
}
