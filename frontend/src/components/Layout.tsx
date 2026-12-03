import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

/** 모바일 우선: 상단 바 + 본문 + 하단 탭 (내 조행 · 피드 · 지도 · 기록하기) */
export default function Layout() {
  const { auth, logout } = useAuth()

  const tab = ({ isActive }: { isActive: boolean }) =>
    `flex flex-1 flex-col items-center py-2 text-xs ${isActive ? 'text-sea-700 font-semibold' : 'text-slate-500'}`

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between bg-sea-700 px-4 py-3 text-white pt-[max(0.75rem,env(safe-area-inset-top))]">
        <h1 className="text-lg font-bold">낚시 로그북</h1>
        <div className="flex items-center gap-3 text-sm">
          <Link to={`/users/${auth?.userId}`} className="opacity-80 underline-offset-2 active:underline">
            {auth?.nickname}
          </Link>
          <button onClick={logout} className="rounded bg-white/15 px-2 py-1">
            로그아웃
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 py-4 pb-24">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-lg border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <NavLink to="/" end className={tab}>
          <span className="text-xl">📒</span>내 조행
        </NavLink>
        <NavLink to="/feed" className={tab}>
          <span className="text-xl">🎣</span>피드
        </NavLink>
        <NavLink to="/map" className={tab}>
          <span className="text-xl">🗺️</span>지도
        </NavLink>
        <NavLink to="/trips/new" className={tab}>
          <span className="text-xl">➕</span>기록하기
        </NavLink>
      </nav>
    </div>
  )
}
