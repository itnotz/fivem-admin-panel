import { useNavigate } from 'react-router-dom'
import { Settings, LogOut, ChevronDown } from 'lucide-react'
import { Dropdown, DropdownItem, DropdownSeparator } from '../ui/Dropdown.jsx'
import { Avatar } from '../ui/Avatar.jsx'
import { useAuth } from '../../providers/AuthProvider.jsx'
import { usePermissions } from '../../hooks/usePermissions.js'
import { titleCase } from '../../lib/format.js'

export function UserMenu() {
  const { user, logout } = useAuth()
  const { roleDef } = usePermissions()
  const navigate = useNavigate()
  const roleLabel = roleDef?.label || titleCase(user?.role || '')
  const roleColor = roleDef?.color

  return (
    <Dropdown
      align="end"
      className="w-[240px]"
      trigger={
        <button className="flex items-center gap-2 h-9 pl-1 pr-2 rounded-full border border-line bg-elevated/60 hover:bg-hover transition-colors">
          <Avatar name={user?.username} size="sm" />
          <span className="hidden sm:flex flex-col items-start leading-none">
            <span className="text-[12.5px] font-semibold text-ink max-w-[110px] truncate">{user?.username}</span>
            <span className="text-[10px] mt-0.5" style={roleColor ? { color: roleColor } : undefined}>{roleLabel}</span>
          </span>
          <ChevronDown className="size-3.5 text-ink-3" />
        </button>
      }
    >
      <div className="flex items-center gap-2.5 px-2 py-2">
        <Avatar name={user?.username} size="md" />
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-ink truncate">{user?.username}</div>
          <div className="text-[11.5px] font-medium" style={roleColor ? { color: roleColor } : { color: 'var(--ink-3)' }}>{roleLabel}</div>
        </div>
      </div>
      <DropdownSeparator />
      <DropdownItem icon={Settings} onSelect={() => navigate('/settings')}>Settings</DropdownItem>
      <DropdownItem icon={LogOut} danger onSelect={() => { logout(); navigate('/login') }}>Sign out</DropdownItem>
    </Dropdown>
  )
}
