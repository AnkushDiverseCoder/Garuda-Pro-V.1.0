import { cn } from '@/lib/utils'
import { useIndices } from '@/hooks/useMarket'
import { IndexTile } from './IndexTile'

/* Row of index tiles. Scrolls sideways on phones, fills the full width above.
   Pass `indices` to show your own list; otherwise it reads useIndices(). */
export function IndexStrip({ indices, className }) {
  const { data } = useIndices()
  const list = indices ?? data
  return (
    <div className={cn('-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 lg:gap-4 xl:[grid-template-columns:repeat(var(--n),minmax(0,1fr))] 2xl:gap-5', className)}
      style={{ '--n': Math.max(1, list.length) }}>
      {list.map((i) => <IndexTile key={i.nm} {...i} />)}
    </div>
  )
}
