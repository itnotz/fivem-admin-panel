import { useLocation } from 'react-router-dom'
import { Hammer, ArrowLeft } from 'lucide-react'
import { Button } from '../ui/Button.jsx'
import { useNavigate } from 'react-router-dom'
import { DESTINATIONS } from '../../lib/pageRegistry.js'

/** Shown for routes not yet rebuilt in the new UI. */
export default function RebuildPlaceholder() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const dest = DESTINATIONS.find((d) => d.path === pathname)
  const Icon = dest?.icon || Hammer

  return (
    <div className="min-h-[60vh] grid place-items-center px-6">
      <div className="card rounded-3xl px-10 py-12 max-w-lg w-full text-center animate-rise">
        <div className="mx-auto grid place-items-center size-16 rounded-2xl bg-accent-soft text-accent mb-5">
          <Icon className="size-8" strokeWidth={1.6} />
        </div>
        <h2 className="text-[20px] font-bold tracking-tight text-ink">{dest?.label || 'Coming soon'}</h2>
        <p className="text-[13.5px] text-ink-3 mt-2 leading-relaxed">
          This section is being rebuilt in the new Apple-style interface. The data and tools are
          intact on the backend — the redesigned screen is on its way.
        </p>
        <div className="flex items-center justify-center gap-2 mt-6">
          <Button variant="secondary" onClick={() => navigate('/dashboard')}>
            <ArrowLeft className="size-4" /> Back to Dashboard
          </Button>
        </div>
      </div>
    </div>
  )
}
