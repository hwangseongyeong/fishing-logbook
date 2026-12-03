import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useInfiniteQuery, type QueryKey } from '@tanstack/react-query'
import type { FeedItem, PagedFeed } from '../api/types'
import { formatFishedAt } from '../lib/format'
import LikeButton from './LikeButton'

interface Props {
  queryKey: QueryKey
  fetchPage: (page: number) => Promise<PagedFeed>
  /** 프로필 화면처럼 작성자가 뻔하면 작성자 줄을 숨김 */
  hideAuthor?: boolean
  empty: ReactNode
}

/** 공개 조행 카드 목록 + "더 보기" 페이지네이션 (피드 · 프로필 공용) */
export default function FeedList({ queryKey, fetchPage, hideAuthor, empty }: Props) {
  const feed = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
  })

  if (feed.isPending) return <p className="py-10 text-center text-slate-500">불러오는 중…</p>
  if (feed.isError) return <p className="py-10 text-center text-red-600">{feed.error.message}</p>

  const items = feed.data.pages.flatMap((p) => p.items)
  if (items.length === 0) return <div className="py-14 text-center text-slate-500">{empty}</div>

  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.tripId}>
            <FeedCard item={item} hideAuthor={hideAuthor} />
          </li>
        ))}
      </ul>
      {feed.hasNextPage && (
        <button
          type="button"
          onClick={() => feed.fetchNextPage()}
          disabled={feed.isFetchingNextPage}
          className="w-full rounded-lg border border-slate-300 bg-white py-2.5 text-sm text-slate-600 disabled:opacity-50"
        >
          {feed.isFetchingNextPage ? '불러오는 중…' : '더 보기'}
        </button>
      )}
    </div>
  )
}

function FeedCard({ item, hideAuthor }: { item: FeedItem; hideAuthor?: boolean }) {
  return (
    <article className="card space-y-3">
      {!hideAuthor && (
        <Link to={`/users/${item.authorId}`} className="flex items-center gap-2 text-sm">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sea-100 text-xs font-bold text-sea-700">
            {item.authorNickname.slice(0, 1)}
          </span>
          <span className="font-semibold">{item.authorNickname}</span>
        </Link>
      )}

      <Link to={`/trips/${item.tripId}`} className="flex gap-3 active:opacity-70">
        {item.thumbnailUrl ? (
          <img src={item.thumbnailUrl} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
        ) : (
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-sea-50 text-3xl">🎣</div>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold">{item.title}</h2>
          <p className="text-sm text-slate-500">
            {formatFishedAt(item.fishedAt)}
            {item.placeName && ` · ${item.placeName}`}
          </p>
          <p className="mt-1 truncate text-sm">
            {item.topSpecies.length > 0 ? (
              <>
                {item.topSpecies.join(', ')} <span className="text-slate-500">· {item.totalCatchCount}마리</span>
              </>
            ) : (
              <span className="text-slate-400">조과 없음</span>
            )}
          </p>
        </div>
      </Link>

      <div className="flex items-center gap-4 border-t border-slate-100 pt-2">
        <LikeButton tripId={item.tripId} liked={item.likedByMe} count={item.likeCount} />
        <Link to={`/trips/${item.tripId}#comments`} className="flex items-center gap-1 text-sm text-slate-500">
          <span className="text-base">💬</span>
          {item.commentCount}
        </Link>
      </div>
    </article>
  )
}
