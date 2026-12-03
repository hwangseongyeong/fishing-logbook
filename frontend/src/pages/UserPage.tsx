import { useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import FeedList from '../components/FeedList'

/** 사용자 프로필: 닉네임 · 출조/팔로워/팔로잉 수 · 팔로우 버튼 · 공개 조행 */
export default function UserPage() {
  const id = Number(useParams().id)
  const { auth } = useAuth()
  const isMe = auth?.userId === id
  const queryClient = useQueryClient()

  const profile = useQuery({ queryKey: ['users', id], queryFn: () => api.user(id), enabled: Number.isFinite(id) })

  const follow = useMutation({
    mutationFn: (next: boolean) => (next ? api.follow(id) : api.unfollow(id)),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['users', id] })
      queryClient.invalidateQueries({ queryKey: ['feed', 'following'] })
    },
  })

  if (profile.isPending) return <p className="py-10 text-center text-slate-500">불러오는 중…</p>
  if (profile.isError) return <p className="py-10 text-center text-red-600">{profile.error.message}</p>
  const p = profile.data
  // 누르는 동안엔 누른 쪽으로 보여준다
  const following = follow.isPending ? follow.variables : p.followedByMe

  return (
    <div className="space-y-4">
      <section className="card">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sea-100 text-lg font-bold text-sea-700">
            {p.nickname.slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-bold">
              {p.nickname}
              {isMe && <span className="ml-1 text-sm font-normal text-slate-500">(나)</span>}
            </h2>
          </div>
          {!isMe && (
            <button
              type="button"
              onClick={() => follow.mutate(!following)}
              disabled={follow.isPending}
              className={`shrink-0 rounded-lg px-4 py-2 text-sm font-semibold ${
                following ? 'border border-slate-300 bg-white text-slate-700' : 'bg-sea-700 text-white'
              }`}
            >
              {following ? '팔로잉' : '팔로우'}
            </button>
          )}
        </div>
        <dl className="mt-4 grid grid-cols-3 text-center">
          {[
            ['출조', p.tripCount],
            ['팔로워', p.followerCount],
            ['팔로잉', p.followingCount],
          ].map(([k, v]) => (
            <div key={k}>
              <dd className="text-lg font-bold text-sea-700">{v}</dd>
              <dt className="text-xs text-slate-500">{k}</dt>
            </div>
          ))}
        </dl>
        {follow.isError && <p className="mt-2 text-sm text-red-600">{follow.error.message}</p>}
      </section>

      <h3 className="font-semibold">공개 조행</h3>
      <FeedList
        queryKey={['users', id, 'trips']}
        fetchPage={(page) => api.userTrips(id, page)}
        hideAuthor
        empty="공개한 조행이 없어요"
      />
    </div>
  )
}
