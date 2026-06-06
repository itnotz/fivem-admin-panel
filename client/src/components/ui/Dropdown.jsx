import * as DM from '@radix-ui/react-dropdown-menu'
import { cn } from '../../lib/cn.js'

export function Dropdown({ trigger, children, align = 'end', sideOffset = 8, className }) {
  return (
    <DM.Root>
      <DM.Trigger asChild>{trigger}</DM.Trigger>
      <DM.Portal>
        <DM.Content
          align={align}
          sideOffset={sideOffset}
          className={cn(
            'z-[1500] min-w-[200px] glass-strong rounded-xl shadow-lg p-1.5 data-[state=open]:animate-rise',
            className
          )}
        >
          {children}
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  )
}

export function DropdownItem({ icon: Icon, children, danger, className, ...props }) {
  return (
    <DM.Item
      className={cn(
        'flex items-center gap-2.5 px-2.5 h-9 rounded-lg text-[13px] cursor-pointer outline-none select-none',
        'data-[highlighted]:bg-hover transition-colors',
        danger ? 'text-danger data-[highlighted]:bg-danger-soft' : 'text-ink-2 data-[highlighted]:text-ink',
        className
      )}
      {...props}
    >
      {Icon && <Icon className="size-4 shrink-0" />}
      {children}
    </DM.Item>
  )
}

export const DropdownLabel = ({ children }) => (
  <DM.Label className="px-2.5 pt-2 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-ink-3">{children}</DM.Label>
)
export const DropdownSeparator = () => <DM.Separator className="my-1 h-px bg-line" />
