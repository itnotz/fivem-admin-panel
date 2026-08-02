import { HelpCircle } from 'lucide-react'
import { useTour, TOURS_ENABLED } from '../../providers/TourProvider.jsx'
import { Tooltip } from '../ui/Tooltip.jsx'

/**
 * Replays the guided tour for the current page, falling back to the welcome
 * tour when the page has none of its own. Renders nothing while tours are
 * switched off, rather than offering a button that does nothing.
 */
export function TourButton() {
  const tour = useTour()
  if (!TOURS_ENABLED || !tour) return null

  const hasPageTour = tour.hasTourForPath()

  return (
    <Tooltip label={hasPageTour ? 'Tour this page' : 'Show the welcome tour'}>
      <button
        onClick={() => { if (!tour.start()) tour.start('welcome') }}
        aria-label="Guided tour"
        className="grid place-items-center size-8 rounded-lg text-ink-3 hover:text-ink hover:bg-hover transition-colors"
      >
        <HelpCircle className="size-[18px]" />
      </button>
    </Tooltip>
  )
}
