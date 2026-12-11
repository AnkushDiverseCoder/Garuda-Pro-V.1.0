import { useState } from 'react'
import { ProjectSwitcher } from '@/components/ui'
import { useDesks } from '@/hooks/useDesks'

/* Desk switcher: the admin sees every desk, a user only their own. */
export function DeskSwitcher({ compact = false, className }) {
  const { data: desks, defaultId } = useDesks()
  const [desk, setDesk] = useState(defaultId)
  return <ProjectSwitcher label="Desks" items={desks} value={desk} onChange={setDesk} compact={compact} className={className} />
}
