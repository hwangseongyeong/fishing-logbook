import { useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import FeedList from '../components/FeedList'

type Scope = 'all' | 'following'

/** 공개 조행 피드: 전체 / 팔로잉. 탭은 ?tab= 에 둬서 상세 갔다 돌아와도 유지 */
export default function FeedPage() {
  const [params, setParams] = useSearchParams()
  const scope: Scope = params.get('tab') === 'following' ? 'following' : 'all'

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 rounded-lg bg-white p-1 text-sm shadow-sm ring-1 ring-slate-200">
        {(['all', 'following'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setParams(s === 'all' ? {} : { tab: s }, { replace: true })}
            className={`rounded-md py-2 ${scope === s ? 'bg-sea-700 font-semibold text-white' : 'text-slate-600'}`}
          >
            {s === 'all' ? '전체' : '팔로잉'}
          </button>
        ))}
      </div>

      <FeedList
        key={scope}
        queryKey={['feed', scope]}
        fetchPage={(page) => api.feed(scope, page)}
        empty={
          scope === 'all' ? (
            <>아직 공개된 조행이 없어요.<br />기록할 때 "공개"로 저장하면 여기에 보여요.</>
          ) : (
            <>팔로우한 사람의 공개 조행이 없어요.<br />전체 피드에서 작성자 이름을 눌러 팔로우해 보세요.</>
          )
        }
      />
    </div>
  )
}
