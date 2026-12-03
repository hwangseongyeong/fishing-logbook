import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { formatRelative } from '../lib/format'

/** 조행 상세의 댓글 목록 + 입력. 본인 댓글만 삭제 가능 */
export default function Comments({ tripId }: { tripId: number }) {
  const { auth } = useAuth()
  const queryClient = useQueryClient()
  const [content, setContent] = useState('')

  const comments = useQuery({ queryKey: ['trips', tripId, 'comments'], queryFn: () => api.comments(tripId) })

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['trips', tripId] })
    queryClient.invalidateQueries({ queryKey: ['feed'] })
    queryClient.invalidateQueries({ queryKey: ['users'] })
  }
  const add = useMutation({
    mutationFn: (text: string) => api.addComment(tripId, text),
    onSuccess: () => {
      setContent('')
      refresh()
    },
  })
  const del = useMutation({ mutationFn: api.deleteComment, onSuccess: refresh })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const text = content.trim()
    if (text) add.mutate(text)
  }

  return (
    <section id="comments" className="card scroll-mt-20">
      <h3 className="mb-3 font-semibold">
        댓글 <span className="font-normal text-slate-500">{comments.data?.length ?? ''}</span>
      </h3>

      {comments.isError && <p className="text-sm text-red-600">{comments.error.message}</p>}
      {comments.data?.length === 0 && <p className="text-sm text-slate-400">첫 댓글을 남겨 보세요</p>}

      <ul className="space-y-3">
        {comments.data?.map((c) => (
          <li key={c.id} className="text-sm">
            <div className="flex items-baseline gap-2">
              <Link to={`/users/${c.authorId}`} className="font-semibold">{c.authorNickname}</Link>
              <span className="text-xs text-slate-400">{formatRelative(c.createdAt)}</span>
              {c.authorId === auth?.userId && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm('댓글을 삭제할까요?')) del.mutate(c.id)
                  }}
                  disabled={del.isPending}
                  className="ml-auto text-xs text-slate-400"
                >
                  삭제
                </button>
              )}
            </div>
            <p className="whitespace-pre-wrap break-words">{c.content}</p>
          </li>
        ))}
      </ul>

      <form onSubmit={submit} className="mt-4 flex gap-2">
        <input
          className="input flex-1"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="댓글 달기"
          maxLength={1000}
          aria-label="댓글"
        />
        <button
          type="submit"
          disabled={add.isPending || !content.trim()}
          className="shrink-0 rounded-lg bg-sea-700 px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          등록
        </button>
      </form>
      {(add.isError || del.isError) && (
        <p className="mt-2 text-sm text-red-600">{(add.error ?? del.error)?.message}</p>
      )}
    </section>
  )
}
