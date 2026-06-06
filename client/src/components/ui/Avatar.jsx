import { cn } from '../../lib/cn.js'
import { initials as toInitials } from '../../lib/format.js'

const SIZES = { sm: 'size-7 text-[11px]', md: 'size-9 text-[13px]', lg: 'size-12 text-[16px]', xl: 'size-16 text-[22px]' }

export function Avatar({ name, src, size = 'md', className }) {
  return (
    <div
      className={cn(
        'relative shrink-0 grid place-items-center rounded-full overflow-hidden font-semibold',
        'bg-accent-soft text-accent border border-line',
        SIZES[size], className
      )}
    >
      {src ? (
        <img src={src} alt={name || ''} className="size-full object-cover" />
      ) : (
        <span>{toInitials(name)}</span>
      )}
    </div>
  )
}
