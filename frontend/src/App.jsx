import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './auth/AuthContext.jsx'
import AppShell from './layout/AppShell.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import UiKit from './pages/UiKit.jsx'
import { ComingSoonPage } from './templates/ComingSoonPage.jsx'
import { NAV } from './nav.js'

function Protected({ children }) {
  const { user } = useAuth()
  return user ? children : <Navigate to="/" replace />
}

export default function App() {
  const { user } = useAuth()
  return (
    <Routes>
      <Route path="/" element={user ? <Navigate to="/app/dashboard" replace /> : <Login />} />
      {/* component preview — open without logging in */}
      <Route path="/ui" element={<UiKit />} />
      <Route path="/app" element={<Protected><AppShell /></Protected>}>
        <Route index element={<Navigate to="/app/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="ui" element={<UiKit embedded />} />
        {NAV.filter((n) => n.to !== '/app/dashboard').map((n) => (
          <Route key={n.to} path={n.to.replace('/app/', '') + '/*'} element={<ComingSoonPage title={n.label} />} />
        ))}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
