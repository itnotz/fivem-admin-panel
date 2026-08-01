import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Search } from 'lucide-react'
import { Kbd } from '../ui/Kbd.jsx'
import { ThemeToggle } from './ThemeToggle.jsx'
import { NotificationBell } from './NotificationBell.jsx'
import { UserMenu } from './UserMenu.jsx'
import { TourButton } from './TourButton.jsx'
import { useCommandPalette } from '../../providers/CommandPaletteProvider.jsx'
import { pageNameForPath } from '../../lib/pageRegistry.js'

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  const date = now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: true })
  return `${date} · ${time}`
}

export function TopBar() {
  const { pathname } = useLocation()
  const { open } = useCommandPalette()
  const clock = useClock()
  const pageName = pageNameForPath(pathname)

  return (
    <header className="sticky top-0 z-[400] h-14 flex items-center gap-3 px-4 sm:px-5 glass border-b border-line">
      <div className="flex items-center gap-2.5 shrink-0">
        <img src="/bluebird-logo.png" alt="BlueBirdRP" className="size-8 object-contain" />
        <span className="hidden sm:block h-5 w-px bg-line" />
        <span className="text-[14px] font-semibold text-ink tracking-tight">{pageName}</span>
        <span className="hidden md:flex items-center gap-1.5 text-[12px] text-ink-3">
          <span className="size-1.5 rounded-full bg-success" />
          BlueBirdRP
        </span>
      </div>

      <button
        data-tour="global-search"
        onClick={() => open()}
        className="group mx-auto hidden sm:flex items-center gap-2.5 h-9 w-full max-w-[440px] px-3 rounded-xl
                   bg-elevated/60 border border-line text-ink-3 hover:border-line-strong hover:bg-hover transition-colors"
      >
        <Search className="size-4" />
        <span className="text-[13px]">Search characters, vehicles, pages…</span>
        <span className="ml-auto flex items-center gap-1"><Kbd>⌘</Kbd><Kbd>K</Kbd></span>
      </button>

      <div className="flex items-center gap-1.5 ml-auto sm:ml-0 shrink-0">
        <span className="hidden lg:block text-[11.5px] text-ink-3 tnum mr-1">{clock}</span>
        <TourButton />
        <span data-tour="theme" className="contents"><ThemeToggle /></span>
        <span data-tour="notifications" className="contents"><NotificationBell /></span>
        <span data-tour="user-menu" className="contents"><UserMenu /></span>
      </div>
    </header>
  )
}
