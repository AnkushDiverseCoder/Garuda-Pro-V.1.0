import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { Button } from './button'
import { Tooltip } from './tooltip'

/* Light / dark switch — saved as localStorage.garuda_mode (same key as old app). */
export function useTheme() {
  const [mode, setMode] = useState(() => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'))
  useEffect(() => {
    document.documentElement.classList.toggle('dark', mode === 'dark')
    try { localStorage.setItem('garuda_mode', mode) } catch { /* ignore */ }
  }, [mode])
  return [mode, setMode]
}

export function ThemeToggle() {
  const [mode, setMode] = useTheme()
  const dark = mode === 'dark'
  return (
    <Tooltip content={dark ? 'Light mode' : 'Dark mode'}>
      <Button variant="ghost" size="icon" aria-label="Toggle dark mode" onClick={() => setMode(dark ? 'light' : 'dark')}>
        {dark ? <Sun /> : <Moon />}
      </Button>
    </Tooltip>
  )
}
