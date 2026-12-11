import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './auth/AuthContext.jsx'
import AppShell from './layout/AppShell.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import UiKit from './pages/UiKit.jsx'
import Settings from './pages/Settings.jsx'
import { ComingSoonPage } from './templates/ComingSoonPage.jsx'
import { HIDDEN, leaves } from './nav.js'

/* Pages already moved over (each cycle adds its own) */
const BUILT = ['/app/dashboard', '/app/settings']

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
        <Route path="settings" element={<Settings />} />
        {/* every page not moved over yet: the shared coming-soon template with
            the old menu's note. A cycle replaces its entries with real pages. */}
        {[...leaves(), ...HIDDEN].filter((p) => !BUILT.includes(p.to)).map((p) => (
          <Route key={p.to} path={p.to.replace('/app/', '')} element={<ComingSoonPage title={p.label} section={p.section} text={p.note || undefined} />} />
        ))}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
