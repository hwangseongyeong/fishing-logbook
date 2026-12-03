import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from './auth/AuthContext'
import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'
import TripListPage from './pages/TripListPage'
import TripNewPage from './pages/TripNewPage'
import TripDetailPage from './pages/TripDetailPage'
import MapPage from './pages/MapPage'
import FeedPage from './pages/FeedPage'
import UserPage from './pages/UserPage'

function RequireAuth({ children }: { children: ReactNode }) {
  const { auth } = useAuth()
  const location = useLocation()
  if (!auth) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <>{children}</>
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<TripListPage />} />
        <Route path="trips/new" element={<TripNewPage />} />
        <Route path="trips/:id" element={<TripDetailPage />} />
        <Route path="feed" element={<FeedPage />} />
        <Route path="map" element={<MapPage />} />
        <Route path="users/:id" element={<UserPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
