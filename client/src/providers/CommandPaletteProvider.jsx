import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Command } from 'cmdk'
import * as Dialog from '@radix-ui/react-dialog'
import { AnimatePresence, motion } from 'framer-motion'
import { Users, Car, Smartphone, Home, CornerDownLeft } from 'lucide-react'
import { DESTINATIONS, visibleToRole } from '../lib/pageRegistry.js'
import { usePermissions } from '../hooks/usePermissions.js'
import { useGlobalSearch } from '../hooks/useGlobalSearch.js'
import { useHotkey } from '../hooks/useHotkey.js'
import { useAuth } from './AuthProvider.jsx'
import { Kbd } from '../components/ui/Kbd.jsx'

const Ctx = createContext(null)

function matchDest(d, q) {
  if (!q) return true
  const hay = `${d.label} ${d.keywords || ''} ${d.path}`.toLowerCase()
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((t) => hay.includes(t))
}

export function CommandPaletteProvider({ children }) {
  const [isOpen, setOpen] = useState(false)
  const open = useCallback(() => setOpen(true), [])
  const close = useCallback(() => setOpen(false), [])
  const toggle = useCallback(() => setOpen((v) => !v), [])

  const { isAuthed } = useAuth()
  useHotkey('k', (e) => { e.preventDefault(); if (isAuthed) toggle() }, { meta: true })

  const value = useMemo(() => ({ isOpen, open, close, toggle }), [isOpen, open, close, toggle])
  return (
    <Ctx.Provider value={value}>
      {children}
      {isAuthed && <CommandPalette open={isOpen} onClose={close} />}
    </Ctx.Provider>
  )
}

export function useCommandPalette() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useCommandPalette must be used within CommandPaletteProvider')
  return ctx
}

function CommandPalette({ open, onClose }) {
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const { roleDef } = usePermissions()
  const { results, loading, tooShort } = useGlobalSearch(query)

  const go = (path) => { onClose(); setQuery(''); navigate(path) }

  const destinations = useMemo(
    () => DESTINATIONS.filter((d) => visibleToRole(d, roleDef) && matchDest(d, query)),
    [roleDef, query]
  )

  const ent = results
  const hasEntities = (ent.players?.length || ent.vehicles?.length || ent.phones?.length || ent.houses?.length) > 0

  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="fixed inset-0 z-[1200] bg-black/40 backdrop-blur-md"
              />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount aria-label="Command palette">
              <motion.div
                initial={{ opacity: 0, scale: 0.98, y: -8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98, y: -8 }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="fixed left-1/2 top-[14vh] z-[1201] -translate-x-1/2 w-[min(92vw,620px)]"
              >
                <Command
                  shouldFilter={false}
                  loop
                  className="glass-strong rounded-2xl shadow-lg overflow-hidden"
                >
                  <div className="flex items-center gap-2.5 px-4 border-b border-line">
                    <svg className="size-4 text-ink-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                    <Command.Input
                      autoFocus
                      value={query}
                      onValueChange={setQuery}
                      placeholder="Search pages, characters, vehicles, phones…"
                      className="flex-1 h-12 bg-transparent outline-none text-[14px] text-ink placeholder:text-ink-3"
                    />
                    <Kbd>esc</Kbd>
                  </div>

                  <Command.List className="max-h-[52vh] overflow-y-auto p-2">
                    {!destinations.length && !hasEntities && !loading && (
                      <div className="py-10 text-center text-[13px] text-ink-3">
                        {tooShort ? 'Type at least 2 characters to search records' : `No results for "${query}"`}
                      </div>
                    )}

                    {destinations.length > 0 && (
                      <Command.Group heading={<GroupHeading>Go to</GroupHeading>}>
                        {destinations.map((d) => (
                          <Item key={`nav-${d.key}`} value={`nav-${d.key}`} onSelect={() => go(d.path)}>
                            <d.icon className="size-4 text-ink-3 shrink-0" />
                            <span className="text-ink">{d.label}</span>
                            <span className="text-ink-3 text-[12px] truncate">{d.desc}</span>
                            {!d.built && <span className="ml-auto text-[10px] font-semibold text-ink-3 bg-hover rounded-full px-2 py-0.5">Soon</span>}
                            <EnterHint />
                          </Item>
                        ))}
                      </Command.Group>
                    )}

                    {ent.players?.length > 0 && (
                      <Command.Group heading={<GroupHeading>Characters</GroupHeading>}>
                        {ent.players.map((p, i) => (
                          <Item key={`p-${i}`} value={`p-${i}-${p.identifier}`} onSelect={() => go(`/players/${p.identifier}`)}>
                            <Users className="size-4 text-ink-3 shrink-0" />
                            <span className="text-ink">{p.name}</span>
                            <span className="text-ink-3 text-[12px]">{p.job || '—'}</span>
                            <span className="ml-auto text-ink-3 text-[11px] mono truncate max-w-[180px]">{p.identifier}</span>
                          </Item>
                        ))}
                      </Command.Group>
                    )}

                    {ent.vehicles?.length > 0 && (
                      <Command.Group heading={<GroupHeading>Vehicles</GroupHeading>}>
                        {ent.vehicles.map((v, i) => (
                          <Item key={`v-${i}`} value={`v-${i}-${v.plate}`} onSelect={() => go(`/vehicles?search=${encodeURIComponent(v.plate)}`)}>
                            <Car className="size-4 text-ink-3 shrink-0" />
                            <span className="text-ink mono">{v.plate}</span>
                            <span className="text-ink-3 text-[12px]">{v.model}</span>
                            <span className="ml-auto text-ink-3 text-[12px] truncate max-w-[180px]">{v.player_name || '—'}</span>
                          </Item>
                        ))}
                      </Command.Group>
                    )}

                    {ent.phones?.length > 0 && (
                      <Command.Group heading={<GroupHeading>Phones</GroupHeading>}>
                        {ent.phones.map((ph, i) => (
                          <Item key={`ph-${i}`} value={`ph-${i}-${ph.phone_number}`} onSelect={() => go(`/phones?search=${encodeURIComponent(ph.phone_number)}`)}>
                            <Smartphone className="size-4 text-ink-3 shrink-0" />
                            <span className="text-ink mono">{ph.phone_number}</span>
                            <span className="ml-auto text-ink-3 text-[12px] truncate max-w-[180px]">{ph.player_name || '—'}</span>
                          </Item>
                        ))}
                      </Command.Group>
                    )}

                    {ent.houses?.length > 0 && (
                      <Command.Group heading={<GroupHeading>Housing</GroupHeading>}>
                        {ent.houses.map((h, i) => (
                          <Item key={`h-${i}`} value={`h-${i}-${h.houseId}`} onSelect={() => go(`/housing?search=${encodeURIComponent(h.houseId)}`)}>
                            <Home className="size-4 text-ink-3 shrink-0" />
                            <span className="text-ink">{h.address || h.houseId}</span>
                            <span className="ml-auto text-ink-3 text-[12px] truncate max-w-[180px]">{h.owner_name || '—'}</span>
                          </Item>
                        ))}
                      </Command.Group>
                    )}
                  </Command.List>
                </Command>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}

const GroupHeading = ({ children }) => (
  <span className="text-[10.5px] font-bold uppercase tracking-wider text-ink-3">{children}</span>
)
function Item({ value, onSelect, children }) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="flex items-center gap-2.5 px-2.5 h-10 rounded-xl text-[13px] cursor-pointer
                 data-[selected=true]:bg-accent-soft data-[selected=true]:text-accent transition-colors outline-none [&>span]:truncate"
    >
      {children}
    </Command.Item>
  )
}
const EnterHint = () => (
  <CornerDownLeft className="size-3.5 text-ink-3 opacity-0 ml-auto group-data-[selected=true]:opacity-100" />
)
