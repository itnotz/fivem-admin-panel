import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck } from 'lucide-react'
import api from '../../lib/api.js'
import { Dropdown } from '../ui/Dropdown.jsx'
import { IconButton } from '../ui/Button.jsx'
import { Tooltip } from '../ui/Tooltip.jsx'
import { relativeTime } from '../../lib/format.js'
import { cn } from '../../lib/cn.js'

const PRIORITY_DOT = { info: 'bg-accent', warning: 'bg-warning', urgent: 'bg-danger' }

export function NotificationBell() {
  const qc = useQueryClient()
  const { data: items = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get('/notifications').then((r) => r.data),
    refetchInterval: 60_000,
    staleTime: 30_000,
  })
  const unread = items.filter((n) => !n.is_read).length

  const markAll = useMutation({
    mutationFn: () => api.patch('/notifications/read-all'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  })
  const markOne = useMutation({
    mutationFn: (id) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  })

  return (
    <Dropdown
      align="end"
      className="w-[340px] p-0"
      trigger={
        <Tooltip label="Notifications">
          <span className="relative inline-flex">
            <IconButton aria-label="Notifications"><Bell className="size-[18px]" /></IconButton>
            {unread > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-danger text-white text-[10px] font-bold grid place-items-center tnum">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </span>
        </Tooltip>
      }
    >
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-line">
        <span className="text-[13px] font-semibold text-ink">Notifications</span>
        {unread > 0 && (
          <button onClick={() => markAll.mutate()} className="text-[12px] text-accent hover:underline inline-flex items-center gap-1">
            <CheckCheck className="size-3.5" /> Mark all read
          </button>
        )}
      </div>
      <div className="max-h-[360px] overflow-y-auto py-1">
        {items.length === 0 ? (
          <div className="py-8 text-center text-[12.5px] text-ink-3">You're all caught up</div>
        ) : (
          items.slice(0, 20).map((n) => (
            <button
              key={n.id}
              onClick={() => !n.is_read && markOne.mutate(n.id)}
              className={cn('w-full text-left px-3.5 py-2.5 flex gap-2.5 hover:bg-hover transition-colors', !n.is_read && 'bg-accent-soft/40')}
            >
              <span className={cn('mt-1.5 size-1.5 rounded-full shrink-0', PRIORITY_DOT[n.priority] || 'bg-ink-3', n.is_read && 'opacity-30')} />
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] font-semibold text-ink truncate">{n.title}</span>
                <span className="block text-[12px] text-ink-2 line-clamp-2">{n.message}</span>
                <span className="block text-[11px] text-ink-3 mt-0.5">{relativeTime(n.created_at)}</span>
              </span>
            </button>
          ))
        )}
      </div>
    </Dropdown>
  )
}
