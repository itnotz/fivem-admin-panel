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
                  'sticky top-0 z-10 bg-elevated/80 backdrop-blur text-left',
                  // px-5 matches CardHeader, so a table inside a card lines its
                  // first column up with the title above it instead of sitting
                  // 6px inboard of it.
                  't-label px-5 py-2.5 border-b border-line whitespace-nowrap',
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
                  'border-b border-line/70 last:border-0 transition-colors',
                  onRowClick && 'cursor-pointer hover:bg-hover',
                  typeof rowClass === 'function' ? rowClass(row) : rowClass
                )}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={cn(
                      dense ? 'px-5 py-2' : 'px-5 py-3', 'align-middle',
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
