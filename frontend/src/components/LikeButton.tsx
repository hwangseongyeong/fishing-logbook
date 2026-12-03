import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'

interface Props {
  tripId: number
  liked: boolean
  count: number
  className?: string
}

/**
 * 누르면 바로 바뀌어 보이고(낙관적), 서버 응답으로 확정. 실패하면 원래 값으로.
 * 끝나면 이 조행을 보여주는 다른 화면(피드 · 프로필 · 상세)을 다시 불러오게 한다.
 */
export default function LikeButton({ tripId, liked, count, className = '' }: Props) {
  const queryClient = useQueryClient()
  const [override, setOverride] = useState<{ liked: boolean; count: number } | null>(null)
  const shown = override ?? { liked, count }

  const toggle = useMutation({
    mutationFn: (next: boolean) => (next ? api.like(tripId) : api.unlike(tripId)),
    onMutate: (next) => setOverride({ liked: next, count: Math.max(0, shown.count + (next ? 1 : -1)) }),
    onSuccess: (r) => setOverride({ liked: r.liked, count: r.likeCount }),
    onError: () => setOverride(null),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['feed'] })
      queryClient.invalidateQueries({ queryKey: ['users'] })
      queryClient.invalidateQueries({ queryKey: ['trips', tripId], exact: true })
    },
  })

  return (
    <button
      type="button"
      onClick={() => toggle.mutate(!shown.liked)}
      disabled={toggle.isPending}
      aria-pressed={shown.liked}
      aria-label={shown.liked ? '좋아요 취소' : '좋아요'}
      className={`flex items-center gap-1 text-sm ${shown.liked ? 'font-semibold text-rose-600' : 'text-slate-500'} ${className}`}
    >
      <span className="text-base">{shown.liked ? '♥' : '♡'}</span>
      {shown.count}
    </button>
  )
}
