import { cn } from '../../lib/cn.js'
import { Loading, EmptyState, ErrorState } from './feedback.jsx'

/**
 * Generic table with built-in loading / empty / error states.
 * columns: { key, header, render(row,i), align?, headerClass?, cellClass?, width? }[]
 */
export function DataTable({
  columns, rows, loading, error, onRetry, onRowClick, rowKey,
  empty, emptyIcon, emptyTitle, emptyMessage, rowClass, className, dense = false,
}) {
  const colCount = columns.length

  return (
    <div data-tour="data-table" className={cn('w-full overflow-x-auto', className)}>
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                style={c.width ? { width: c.width } : undefined}
                className={cn(
                  // Frosted header that stays put while rows scroll under it.
                  'sticky top-0 z-10 bg-elevated/70 backdrop-blur-xl text-left font-semibold uppercase',
                  'tracking-[0.06em] text-[10.5px] text-ink-3 px-4 py-3 whitespace-nowrap',
                  'border-b border-line/80',
                  c.align === 'right' && 'text-right',
                  c.align === 'center' && 'text-center',
                  c.headerClass
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr><td colSpan={colCount}><Loading /></td></tr>
          ) : error ? (
            <tr><td colSpan={colCount}><ErrorState message={typeof error === 'string' ? error : undefined} onRetry={onRetry} /></td></tr>
          ) : !rows?.length ? (
            <tr><td colSpan={colCount}>{empty || <EmptyState icon={emptyIcon} title={emptyTitle} message={emptyMessage} />}</td></tr>
          ) : (
            rows.map((row, i) => (
              <tr
                key={rowKey ? rowKey(row, i) : i}
                onClick={onRowClick ? () => onRowClick(row, i) : undefined}
                className={cn(
                  // Hairline separators rather than a ruled grid, and the last
                  // row keeps none so the list ends flush with the panel.
                  'border-b border-line/45 last:border-0',
                  'transition-colors duration-150',
                  onRowClick && 'cursor-pointer hover:bg-hover active:bg-active',
                  typeof rowClass === 'function' ? rowClass(row) : rowClass
                )}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={cn(
                      // Roomier than before: macOS lists breathe, and the extra
                      // horizontal padding lines cells up with the header.
                      dense ? 'px-4 py-2.5' : 'px-4 py-3', 'align-middle',
                      c.align === 'right' && 'text-right',
                      c.align === 'center' && 'text-center',
                      typeof c.cellClass === 'function' ? c.cellClass(row) : c.cellClass
                    )}
                  >
                    {c.render ? c.render(row, i) : row[c.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

/** Small icon-button cluster for table row actions; stops row-click propagation. */
export function RowActions({ children, className }) {
  return (
    <div className={cn('flex items-center justify-end gap-1', className)} onClick={(e) => e.stopPropagation()}>
      {children}
    </div>
  )
}
