import { PageHeader } from './PageHeader.jsx'
import { StatCard } from './StatCard.jsx'
import { Card } from './Card.jsx'
import { DataTable } from './DataTable.jsx'
import { Pagination } from './Pagination.jsx'
import { FilterChips } from './Tabs.jsx'
import { cn } from '../../lib/cn.js'

/**
 * The standard shape of a browse-and-filter page.
 *
 * Every list screen in the panel was assembling this layout by hand, which is
 * why they drifted: different margins between the filter row and the table,
 * some with a metrics row and most without, chips sometimes above and
 * sometimes below the search box. The Characters page is the version everyone
 * liked, so this is that structure made reusable:
 *
 *   PageHeader
 *   stat row        (optional — 2 up on mobile, 4 up on desktop)
 *   filter row      (search + selects + buttons, wraps)
 *   filter chips    (optional)
 *   Card → DataTable → Pagination
 *
 * Pages keep ownership of their columns, queries and modals; this only owns
 * the chrome, so adopting it is a layout change and never a behaviour one.
 */
export function ListPage({
  title,
  subtitle,
  actions,
  stats,
  filters,
  chips,
  table,
  content,
  pagination,
  children,
}) {
  // `stats` entries may be null so a page can drop a card conditionally —
  // typically when its source table is unavailable.
  const cards = (stats || []).filter(Boolean)
  const hasStats = cards.length > 0

  return (
    <div>
      <PageHeader title={title} subtitle={subtitle} actions={actions} />

      {hasStats && (
        <div className={cn(
          'grid gap-3 mb-5 grid-cols-2',
          cards.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
        )}>
          {cards.map((s, i) => (
            <StatCard
              key={s.key || s.label || i}
              icon={s.icon} tone={s.tone || 'accent'}
              value={s.value} label={s.label} sub={s.sub}
              onClick={s.onClick} trend={s.trend} spark={s.spark}
            />
          ))}
        </div>
      )}

      {filters && (
        <div className="flex items-center gap-2.5 mb-3 flex-wrap">{filters}</div>
      )}

      {chips && (
        <FilterChips
          chips={chips.chips} value={chips.value} onChange={chips.onChange}
          className="mb-4"
        />
      )}

      <Card className="overflow-hidden p-0">
        {/* Most pages hand over a DataTable spec; a few (Housing) render their
            own expandable table and pass it as `content` instead. */}
        {table ? <DataTable {...table} /> : content}
        {/* Hide pagination entirely when there is nothing to page through,
            rather than rendering an empty control under an empty table. */}
        {pagination && pagination.total > 0 && (
          <Pagination
            page={pagination.page}
            total={pagination.total}
            limit={pagination.limit}
            onPage={pagination.onPage}
            onLimit={pagination.onLimit}
            pageSizes={pagination.pageSizes || [25, 50, 100]}
          />
        )}
      </Card>

      {/* Modals, dialogs and anything else the page owns. */}
      {children}
    </div>
  )
}
