import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '../../lib/cn.js'

/**
 * Server-pagination footer.
 * @param {number} page       1-based current page
 * @param {number} total      total row count
 * @param {number} limit      page size
 * @param {(p:number)=>void} onPage
 * @param {number[]} pageSizes optional rows-per-page choices
 * @param {(n:number)=>void} onLimit
 */
export function Pagination({ page, total, limit, onPage, pageSizes, onLimit, className }) {
  const pages = Math.max(1, Math.ceil(total / limit))
  const from = total === 0 ? 0 : (page - 1) * limit + 1
  const to = Math.min(page * limit, total)

  // window of page buttons around current
  const windowed = []
  const start = Math.max(1, Math.min(page - 2, pages - 4))
  const end = Math.min(pages, start + 4)
  for (let p = start; p <= end; p++) windowed.push(p)

  return (
    <div className={cn('flex items-center gap-3 px-4 py-3 border-t border-line', className)}>
      <span className="text-[12px] text-ink-3 tnum">
        {from.toLocaleString()}–{to.toLocaleString()} of {total.toLocaleString()}
      </span>
      {pageSizes && onLimit && (
        <select
          value={limit}
          onChange={(e) => onLimit(Number(e.target.value))}
          className="ml-1 h-7 rounded-lg bg-elevated border border-line text-[12px] text-ink-2 px-2 cursor-pointer outline-none focus:border-accent"
        >
          {pageSizes.map((n) => (
            <option key={n} value={n}>{n} / page</option>
          ))}
        </select>
      )}
      <div className="ml-auto flex items-center gap-1">
        <PageBtn disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous">
          <ChevronLeft className="size-4" />
        </PageBtn>
        {windowed.map((p) => (
          <PageBtn key={p} active={p === page} onClick={() => onPage(p)}>{p}</PageBtn>
        ))}
        <PageBtn disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next">
          <ChevronRight className="size-4" />
        </PageBtn>
      </div>
    </div>
  )
}

function PageBtn({ active, disabled, children, ...props }) {
  return (
    <button
      disabled={disabled}
      className={cn(
        'min-w-[30px] h-7 px-2 rounded-lg border text-[12px] font-medium transition-colors tnum',
        active
          ? 'bg-accent text-accent-ink border-transparent'
          : 'bg-transparent text-ink-2 border-line hover:bg-hover hover:text-ink',
        disabled && 'opacity-30 pointer-events-none'
      )}
      {...props}
    >
      {children}
    </button>
  )
}
