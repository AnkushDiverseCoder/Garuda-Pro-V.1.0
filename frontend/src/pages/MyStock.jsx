import { useParams, useSearchParams } from 'react-router-dom'
import { MyStockDetail } from '@/widgets'

/* Analysis → My Analysis → Part 3: one bought stock (owner, 18 Dec 2026). Layout only.
   ?member=<id> lets the Admin open a teammate's stock (read only). */
export default function MyStock() {
  const { id } = useParams()
  const [params] = useSearchParams()
  return <MyStockDetail id={id} member={params.get('member') || ''} />
}
