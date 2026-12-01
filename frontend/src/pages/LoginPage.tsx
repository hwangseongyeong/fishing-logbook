import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'

type Mode = 'login' | 'signup'

export default function LoginPage() {
  const { auth, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nickname, setNickname] = useState('')

  const mutation = useMutation({
    mutationFn: () => (mode === 'login' ? api.login(email, password) : api.signup(email, password, nickname)),
    onSuccess: (res) => {
      login(res)
      navigate(from, { replace: true })
    },
  })

  if (auth) return <Navigate to={from} replace />

  const submit = (e: FormEvent) => {
    e.preventDefault()
    mutation.mutate()
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <div className="mb-8 text-center">
        <img src="/icon.svg" alt="" className="mx-auto mb-3 h-16 w-16" />
        <h1 className="text-2xl font-bold text-sea-700">낚시 로그북</h1>
        <p className="mt-1 text-sm text-slate-500">조행을 기록하면 날씨·물때는 자동으로</p>
      </div>

      <div className="mb-6 grid grid-cols-2 rounded-lg bg-slate-200 p-1 text-sm">
        {(['login', 'signup'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => {
              setMode(m)
              mutation.reset()
            }}
            className={`rounded-md py-2 ${mode === m ? 'bg-white font-semibold shadow-sm' : 'text-slate-600'}`}
          >
            {m === 'login' ? '로그인' : '회원가입'}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">이메일</label>
          <input id="email" type="email" autoComplete="email" required className="input"
            value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="password">비밀번호</label>
          <input id="password" type="password" required
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            minLength={mode === 'signup' ? 8 : undefined} maxLength={64} className="input"
            value={password} onChange={(e) => setPassword(e.target.value)} />
          {mode === 'signup' && <p className="mt-1 text-xs text-slate-500">8~64자</p>}
        </div>
        {mode === 'signup' && (
          <div>
            <label className="label" htmlFor="nickname">닉네임</label>
            <input id="nickname" required className="input"
              value={nickname} onChange={(e) => setNickname(e.target.value)} />
          </div>
        )}

        {mutation.isError && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{mutation.error.message}</p>
        )}

        <button type="submit" disabled={mutation.isPending} className="btn-primary">
          {mutation.isPending ? '처리 중…' : mode === 'login' ? '로그인' : '가입하고 시작하기'}
        </button>
      </form>
    </div>
  )
}
