/** Date → "YYYY-MM-DDTHH:mm" (datetime-local 입력값, 로컬 시각) */
export function toLocalInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** "2026-11-27T06:00:00" → "11월 27일 (금) 06:00" */
export function formatFishedAt(s: string): string {
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return s
  const day = '일월화수목금토'[d.getDay()]
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${day}) ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 빈 문자열 → null, 숫자 문자열 → number */
export function numOrNull(s: string): number | null {
  if (s.trim() === '') return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

export function strOrNull(s: string): string | null {
  const t = s.trim()
  return t === '' ? null : t
}

/** ISO 시각 → "방금", "5분 전", "3시간 전", "2일 전", 그 이상은 "11월 27일" */
export function formatRelative(iso: string, now = Date.now()): string {
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return iso
  const sec = Math.max(0, Math.round((now - t) / 1000))
  if (sec < 60) return '방금'
  if (sec < 3600) return `${Math.floor(sec / 60)}분 전`
  if (sec < 86400) return `${Math.floor(sec / 3600)}시간 전`
  if (sec < 86400 * 7) return `${Math.floor(sec / 86400)}일 전`
  const d = new Date(t)
  return `${d.getMonth() + 1}월 ${d.getDate()}일`
}
