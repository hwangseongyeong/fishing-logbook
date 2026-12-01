import { useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import type { TripRequest, Visibility } from '../api/types'
import { numOrNull, strOrNull, toLocalInputValue } from '../lib/format'
import { resizeImage } from '../lib/image'

interface CatchRow {
  key: number
  species: string
  count: string
  lengthCm: string
  weightKg: string
  photoUrl: string | null
  uploading: boolean
}

type GeoState =
  | { status: 'idle' }
  | { status: 'locating' }
  | { status: 'ok'; lat: number; lng: number; accuracy: number }
  | { status: 'error'; message: string }

let rowSeq = 0
const emptyRow = (): CatchRow => ({
  key: ++rowSeq, species: '', count: '1', lengthCm: '', weightKg: '', photoUrl: null, uploading: false,
})

export default function TripNewPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [title, setTitle] = useState('')
  const [fishedAt, setFishedAt] = useState(() => toLocalInputValue(new Date()))
  const [placeName, setPlaceName] = useState('')
  const [geo, setGeo] = useState<GeoState>({ status: 'idle' })
  const [visibility, setVisibility] = useState<Visibility>('PRIVATE')
  const [gearsText, setGearsText] = useState('')
  const [memo, setMemo] = useState('')
  const [catches, setCatches] = useState<CatchRow[]>([emptyRow()])
  const [uploadError, setUploadError] = useState<string | null>(null)

  const locate = () => {
    if (!('geolocation' in navigator)) {
      setGeo({ status: 'error', message: '이 브라우저는 위치를 지원하지 않아요' })
      return
    }
    setGeo({ status: 'locating' })
    navigator.geolocation.getCurrentPosition(
      (p) => setGeo({ status: 'ok', lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (err) =>
        setGeo({
          status: 'error',
          message:
            err.code === err.PERMISSION_DENIED
              ? '위치 권한이 거부됐어요 (https 또는 localhost에서만 동작)'
              : '위치를 가져오지 못했어요',
        }),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    )
  }

  const updateRow = (key: number, patch: Partial<CatchRow>) =>
    setCatches((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  const uploadPhoto = async (key: number, file: File) => {
    setUploadError(null)
    updateRow(key, { uploading: true })
    try {
      const { blob, filename } = await resizeImage(file)
      const { url } = await api.upload(blob, filename)
      updateRow(key, { photoUrl: url, uploading: false })
    } catch (e) {
      updateRow(key, { uploading: false })
      setUploadError(e instanceof Error ? e.message : '사진 업로드 실패')
    }
  }

  const mutation = useMutation({
    mutationFn: (req: TripRequest) => api.createTrip(req),
    onSuccess: (trip) => {
      queryClient.invalidateQueries({ queryKey: ['trips', 'me'] })
      queryClient.invalidateQueries({ queryKey: ['stats', 'me'] })
      navigate(`/trips/${trip.id}`, { replace: true, state: { justCreated: true } })
    },
  })

  const anyUploading = catches.some((c) => c.uploading)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const req: TripRequest = {
      title: title.trim(),
      fishedAt: `${fishedAt}:00`,
      placeName: strOrNull(placeName),
      latitude: geo.status === 'ok' ? geo.lat : null,
      longitude: geo.status === 'ok' ? geo.lng : null,
      memo: strOrNull(memo),
      visibility,
      gears: gearsText.split(',').map((g) => g.trim()).filter(Boolean),
      catches: catches
        .filter((c) => c.species.trim() !== '')
        .map((c) => ({
          species: c.species.trim(),
          count: Math.max(1, Number(c.count) || 1),
          lengthCm: numOrNull(c.lengthCm),
          weightKg: numOrNull(c.weightKg),
          photoUrl: c.photoUrl,
        })),
      // weather·waterTemp·tideInfo 는 비워 보내면 서버가 좌표·시각으로 자동 채움
    }
    mutation.mutate(req)
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <h2 className="text-xl font-bold">조행 기록</h2>

      <section className="card space-y-4">
        <div>
          <label className="label" htmlFor="title">제목</label>
          <input id="title" required className="input" placeholder="예) 방파제 광어 조행"
            value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="fishedAt">출조 시각</label>
          <input id="fishedAt" type="datetime-local" required className="input"
            value={fishedAt} onChange={(e) => setFishedAt(e.target.value)} />
        </div>
      </section>

      <section className="card space-y-3">
        <div>
          <label className="label" htmlFor="place">장소</label>
          <input id="place" className="input" placeholder="예) 대부도 방아머리"
            value={placeName} onChange={(e) => setPlaceName(e.target.value)} />
        </div>
        <button type="button" onClick={locate} disabled={geo.status === 'locating'}
          className="w-full rounded-lg border border-sea-500 py-2.5 text-sm font-semibold text-sea-700 active:bg-sea-50 disabled:opacity-50">
          {geo.status === 'locating' ? '위치 확인 중…' : geo.status === 'ok' ? '📍 위치 다시 가져오기' : '📍 현재 위치 사용'}
        </button>
        {geo.status === 'ok' && (
          <p className="text-sm text-slate-600">
            {geo.lat.toFixed(5)}, {geo.lng.toFixed(5)} <span className="text-slate-400">(±{Math.round(geo.accuracy)}m)</span>
            <br />
            <span className="text-sea-700">저장하면 날씨·수온·바람·파고·물때가 자동으로 채워져요</span>
          </p>
        )}
        {geo.status === 'error' && <p className="text-sm text-red-600">{geo.message}</p>}
      </section>

      <section className="card space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">조과</h3>
          <button type="button" onClick={() => setCatches((r) => [...r, emptyRow()])}
            className="text-sm font-semibold text-sea-700">+ 어종 추가</button>
        </div>
        {catches.map((c, i) => (
          <CatchEditor key={c.key} row={c} index={i}
            onChange={(patch) => updateRow(c.key, patch)}
            onPhoto={(f) => uploadPhoto(c.key, f)}
            onRemove={catches.length > 1 ? () => setCatches((r) => r.filter((x) => x.key !== c.key)) : undefined} />
        ))}
        {uploadError && <p className="text-sm text-red-600">{uploadError}</p>}
      </section>

      <section className="card space-y-4">
        <div>
          <label className="label" htmlFor="gears">채비·장비 <span className="font-normal text-slate-400">(쉼표로 구분)</span></label>
          <input id="gears" className="input" placeholder="예) 원투대, 2000번릴"
            value={gearsText} onChange={(e) => setGearsText(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="memo">메모</label>
          <textarea id="memo" rows={3} className="input" value={memo} onChange={(e) => setMemo(e.target.value)} />
        </div>
        <div>
          <span className="label">공개 범위</span>
          <div className="grid grid-cols-2 gap-2">
            {(['PRIVATE', 'PUBLIC'] as const).map((v) => (
              <button key={v} type="button" onClick={() => setVisibility(v)}
                className={`rounded-lg border py-2 text-sm ${visibility === v ? 'border-sea-700 bg-sea-50 font-semibold text-sea-700' : 'border-slate-300 text-slate-600'}`}>
                {v === 'PRIVATE' ? '🔒 나만 보기' : '🌊 공개 (피드·지도)'}
              </button>
            ))}
          </div>
        </div>
      </section>

      {mutation.isError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{mutation.error.message}</p>
      )}

      <button type="submit" disabled={mutation.isPending || anyUploading} className="btn-primary">
        {mutation.isPending ? '저장 중… (날씨·물때 조회)' : anyUploading ? '사진 업로드 중…' : '저장'}
      </button>
    </form>
  )
}

function CatchEditor({ row, index, onChange, onPhoto, onRemove }: {
  row: CatchRow
  index: number
  onChange: (patch: Partial<CatchRow>) => void
  onPhoto: (f: File) => void
  onRemove?: () => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  return (
    <div className={`space-y-2 ${index > 0 ? 'border-t border-slate-100 pt-3' : ''}`}>
      <div className="flex gap-2">
        <input aria-label={`어종 ${index + 1}`} className="input min-w-0 flex-1" placeholder="어종 (예: 광어)"
          value={row.species} onChange={(e) => onChange({ species: e.target.value })} />
        <input aria-label="마릿수" type="number" inputMode="numeric" min={1} className="input w-20 text-center"
          value={row.count} onChange={(e) => onChange({ count: e.target.value })} />
      </div>
      <div className="flex gap-2">
        <input aria-label="길이(cm)" type="number" inputMode="decimal" step="0.1" className="input" placeholder="길이 cm"
          value={row.lengthCm} onChange={(e) => onChange({ lengthCm: e.target.value })} />
        <input aria-label="무게(kg)" type="number" inputMode="decimal" step="0.01" className="input" placeholder="무게 kg"
          value={row.weightKg} onChange={(e) => onChange({ weightKg: e.target.value })} />
      </div>
      <div className="flex items-center gap-3">
        <input ref={fileRef} type="file" accept="image/*" className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) onPhoto(f)
            e.target.value = ''
          }} />
        {row.photoUrl ? (
          <button type="button" onClick={() => fileRef.current?.click()}>
            <img src={row.photoUrl} alt="조과 사진" className="h-20 w-20 rounded-lg object-cover" />
          </button>
        ) : (
          <button type="button" onClick={() => fileRef.current?.click()} disabled={row.uploading}
            className="flex h-20 w-20 items-center justify-center rounded-lg border-2 border-dashed border-slate-300 text-sm text-slate-500">
            {row.uploading ? '업로드…' : '📷 사진'}
          </button>
        )}
        {onRemove && (
          <button type="button" onClick={onRemove} className="ml-auto text-sm text-slate-400">삭제</button>
        )}
      </div>
    </div>
  )
}
