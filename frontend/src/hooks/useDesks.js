import { useAuth } from '@/auth/AuthContext.jsx'
import { DESKS } from '@/data/dummy'

/* Desks the signed-in person may switch between: admin = every desk, user = own.
   Dummy for now; later this reads the team list from the API. */
export function useDesks() {
  const { user } = useAuth()
  const admin = user?.role === 'admin'
  return { data: admin ? DESKS : DESKS.filter((d) => d.id === 'me'), defaultId: admin ? 'admin' : 'me', isDummy: true }
}
