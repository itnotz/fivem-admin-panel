import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ScanFace, Users, Link2, Gavel, Flag, Car, Home, FileText, ShieldAlert,
  Printer, Search, EyeOff, CreditCard, Smartphone,
} from 'lucide-react'
import api from '../lib/api.js'
import { useDebounce } from '../hooks/useDebounce.js'
import { money, dateOnly, dateTime, relativeTime, shortId } from '../lib/format.js'
import {
  PageHeader, StatCard, Card, CardHeader, CardBody, SearchInput, Badge, Avatar,
  Button, DataTable, EmptyState, Loading, ErrorState,
} from '../components/ui/index.js'
import { cn } from '../lib/cn.js'

/**
 * A read-only investigation report on one player.
 *
 * Distinct from the Player Profile: this crosses character boundaries, pools
 * moderation history across the whole licence, and surfaces accounts sharing a
 * connection fingerprint — the part staff actually need for evasion cases.
 */
export default function PlayerDossier() {
  const { identifier } = useParams()
  return identifier ? <Report identifier={identifier} /> : <DossierSearch />
}

/* ── Character picker ───────────────────────────────────────────────── */

function DossierSearch() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const debQ = useDebounce(q, 300)

  const { data, isFetching } = useQuery({
    queryKey: ['dossier-search', debQ],
    queryFn: () => api.get('/dossier/search', { params: { q: debQ } }).then((r) => r.data),
    enabled: debQ.trim().length >= 2,
  })
  const results = data?.results || []

  return (
    <div>
      <PageHeader title="Player Dossier" subtitle="Build a full read-only investigation report on any character" />

      <Card className="p-3 mb-4">
        <SearchInput
          value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Search by character name or identifier…"
        />
      </Card>

      <Card className="overflow-hidden p-0">
        <DataTable
          columns={[
            {
              key: 'name', header: 'Character', render: (r) => (
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={r.name} size="sm" />
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-ink truncate">{r.name}</div>
                    <div className="text-[10.5px] text-ink-3 mono truncate">{shortId(r.identifier)}</div>
                  </div>
                </div>
              ),
            },
            { key: 'job', header: 'Job', width: 160, render: (r) => <span className="text-[12.5px] text-ink-2">{r.job || '—'}</span> },
            { key: 'group', header: 'Group', width: 120, render: (r) => <Badge tone={r.group === 'user' ? 'neutral' : 'accent'}>{r.group || '—'}</Badge> },
            { key: 'seen', header: 'Last Seen', width: 140, render: (r) => <span className="text-[12px] text-ink-3">{r.lastSeen ? relativeTime(r.lastSeen) : '—'}</span> },
          ]}
          rows={results}
          loading={isFetching && debQ.trim().length >= 2}
          rowKey={(r) => r.identifier}
          onRowClick={(r) => navigate(`/dossier/${encodeURIComponent(r.identifier)}`)}
          emptyIcon={Search}
          emptyTitle={debQ.trim().length < 2 ? 'Search for a character' : 'No matches'}
          emptyMessage={debQ.trim().length < 2 ? 'Type at least two characters to search.' : 'No character matches that search.'}
        />
      </Card>
    </div>
  )
}

/* ── The report ─────────────────────────────────────────────────────── */

function Report({ identifier }) {
  const navigate = useNavigate()
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['dossier', identifier],
    queryFn: () => api.get(`/dossier/${encodeURIComponent(identifier)}`).then((r) => r.data),
  })

  if (isLoading) return <Loading label="Building dossier" />
  if (isError) return <ErrorState message="Could not build this dossier." onRetry={refetch} />

  const { subject, summary: s, characters, platforms, linkedAccounts, sanctions,
          flags, reports, staffActions, vehicles, properties, bills, phones } = data

  const riskTone = s.activeSanctions > 0 || s.flagCount > 0 ? 'danger'
    : linkedAccounts.length > 0 ? 'warning' : 'success'

  return (
    <div>
      <PageHeader
        title={subject.name}
        subtitle={`Dossier · ${subject.identifier} · generated ${dateTime(data.generatedAt)}`}
      />

      <Card className="p-3 mb-4">
        <div className="flex items-center gap-2.5 flex-wrap">
          <Button size="sm" variant="ghost" onClick={() => navigate('/dossier')}>
            <Search className="size-3.5" /> New search
          </Button>
          <Button size="sm" variant="ghost" onClick={() => navigate(`/players/${encodeURIComponent(identifier)}`)}>
            <Users className="size-3.5" /> Open profile
          </Button>
          <Button size="sm" variant="ghost" onClick={() => window.print()}>
            <Printer className="size-3.5" /> Print
          </Button>
          {data.redacted && (
            <Badge tone="neutral" className="ml-auto">
              <EyeOff className="size-3" /> IPs hidden for your role
            </Badge>
          )}
        </div>
      </Card>

      {/* Headline risk indicators */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <StatCard icon={Users} tone="accent" value={s.characterCount} label="Characters on Licence" sub="Same account" />
        <StatCard icon={Link2} tone={linkedAccounts.length ? 'warning' : 'neutral'} value={s.linkedAccountCount} label="Linked Accounts" sub="Shared IP or platform ID" />
        <StatCard icon={Gavel} tone={s.activeSanctions ? 'danger' : 'neutral'} value={`${s.activeSanctions}/${s.sanctionCount}`} label="Active Sanctions" sub={`${s.banCount} bans on record`} />
        <StatCard icon={ShieldAlert} tone={riskTone} value={s.flagCount} label="Active Flags" sub={`${s.reportCount} reports involved`} />
      </div>

      {/* Identity */}
      <Card className="mb-4">
        <CardHeader icon={ScanFace} title="Identity" subtitle="Character details and platform identities" />
        <CardBody className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Detail label="Job" value={subject.job ? `${subject.job}${subject.jobGrade != null ? ` (grade ${subject.jobGrade})` : ''}` : '—'} />
          <Detail label="Group" value={subject.group || '—'} />
          <Detail label="Date of Birth" value={subject.dateOfBirth || '—'} />
          <Detail label="Last Seen" value={subject.lastSeen ? dateTime(subject.lastSeen) : 'Never'} />
          {Object.entries(subject.accounts || {}).map(([name, amount]) => (
            <Detail key={name} label={name} value={money(amount)} mono />
          ))}
          <Detail label="Licence" value={platforms.license} mono span />
          {platforms.steam.length > 0 && <Detail label="Steam" value={platforms.steam.join(', ')} mono span />}
          {platforms.discord.length > 0 && <Detail label="Discord" value={platforms.discord.join(', ')} mono span />}
          {platforms.ips.length > 0 && (
            <Detail label={`Known IPs (${platforms.ips.length})`} value={platforms.ips.join(', ')} mono span />
          )}
        </CardBody>
      </Card>

      {/* Linked accounts — the investigative centrepiece */}
      <Card className="mb-4">
        <CardHeader
          icon={Link2} tone={linkedAccounts.length ? 'warning' : 'accent'}
          title="Linked Accounts"
          subtitle="Other licences seen on the same IP or platform identity — possible alts or evasion"
        />
        {linkedAccounts.length === 0 ? (
          <EmptyState icon={Link2} title="No linked accounts" message="No other licence shares a connection fingerprint with this player." />
        ) : (
          <CardBody className="flex flex-col gap-2.5">
            {linkedAccounts.map((link) => (
              <div key={link.licenseHash} className="rounded-xl border border-line bg-surface-2 p-3">
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  <span className="text-[11px] mono text-ink-3 truncate">{shortId(link.licenseHash, 8)}</span>
                  {link.reasons.map((r) => <Badge key={r} tone="warning">{r}</Badge>)}
                  {link.sharedIp && <span className="text-[11px] mono text-ink-3 ml-auto">{link.sharedIp}</span>}
                </div>
                <div className="flex flex-col gap-1">
                  {link.characters.map((c) => (
                    <button
                      key={c.identifier}
                      onClick={() => navigate(`/dossier/${encodeURIComponent(c.identifier)}`)}
                      className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-hover transition-colors"
                    >
                      <Avatar name={c.name} size="sm" />
                      <span className="text-[13px] text-ink flex-1 truncate">{c.name}</span>
                      <span className="text-[11px] text-ink-3">{c.lastSeen ? relativeTime(c.lastSeen) : 'never seen'}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </CardBody>
        )}
      </Card>

      {/* Characters on the licence */}
      <Section icon={Users} title="Characters on This Licence" count={characters.length}>
        <DataTable
          columns={[
            {
              key: 'name', header: 'Character', render: (c) => (
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={c.name} size="sm" />
                  <div className="min-w-0">
                    <div className={cn('text-[13px] truncate', c.isSubject ? 'font-bold text-ink' : 'text-ink')}>
                      {c.name}{c.isSubject && <span className="text-[10px] text-accent ml-1.5">subject</span>}
                    </div>
                    <div className="text-[10.5px] text-ink-3 mono truncate">{shortId(c.identifier)}</div>
                  </div>
                </div>
              ),
            },
            { key: 'job', header: 'Job', width: 150, render: (c) => <span className="text-[12.5px] text-ink-2">{c.job || '—'}</span> },
            { key: 'bank', header: 'Bank', width: 120, align: 'right', render: (c) => <span className="text-[12.5px] tnum text-ink-2">{money(c.accounts?.bank ?? 0)}</span> },
            { key: 'seen', header: 'Last Seen', width: 130, render: (c) => <span className="text-[12px] text-ink-3">{c.lastSeen ? relativeTime(c.lastSeen) : '—'}</span> },
          ]}
          rows={characters} rowKey={(c) => c.identifier}
          onRowClick={(c) => !c.isSubject && navigate(`/dossier/${encodeURIComponent(c.identifier)}`)}
          emptyIcon={Users} emptyTitle="No characters" emptyMessage="No characters found on this licence."
        />
      </Section>

      {/* Moderation */}
      <Section icon={Gavel} title="Moderation History" count={sanctions.length} subtitle="Pooled across every character on the licence">
        <DataTable
          columns={[
            { key: 'type', header: 'Type', width: 110, render: (x) => <Badge tone={x.type === 'ban' ? 'danger' : x.type === 'warning' ? 'warning' : 'neutral'}>{x.type}</Badge> },
            { key: 'reason', header: 'Reason', render: (x) => <span className="text-[13px] text-ink">{x.reason || '—'}</span> },
            { key: 'by', header: 'Issued By', width: 140, render: (x) => <span className="text-[12.5px] text-ink-2">{x.issued_by || '—'}</span> },
            { key: 'status', header: 'Status', width: 100, render: (x) => <Badge tone={x.status === 'active' ? 'danger' : 'neutral'} dot={x.status === 'active'}>{x.status}</Badge> },
            { key: 'when', header: 'Date', width: 120, render: (x) => <span className="text-[12px] text-ink-3">{dateOnly(x.created_at)}</span> },
          ]}
          rows={sanctions} rowKey={(x) => x.id}
          emptyIcon={Gavel} emptyTitle="Clean record" emptyMessage="No sanctions on any character on this licence."
        />
      </Section>

      {flags.length > 0 && (
        <Section icon={Flag} title="Flags" count={flags.length}>
          <CardBody className="flex flex-wrap gap-2">
            {flags.map((f, i) => (
              <Badge key={i} tone={Number(f.flagged) > 0 ? 'danger' : 'neutral'}>
                {f.reason || f.license || `Flag ${i + 1}`}
              </Badge>
            ))}
          </CardBody>
        </Section>
      )}

      <Section icon={FileText} title="Reports Involving This Player" count={reports.length}>
        <DataTable
          columns={[
            { key: 'id', header: 'ID', width: 70, render: (r) => <span className="text-[12px] mono text-ink-3">#{r.id}</span> },
            { key: 'status', header: 'Status', width: 110, render: (r) => <Badge tone={r.closed_at ? 'success' : 'warning'}>{r.closed_at ? 'closed' : 'open'}</Badge> },
            { key: 'closed', header: 'Handled By', render: (r) => <span className="text-[12.5px] text-ink-2">{r.closed_by_name || '—'}</span> },
            { key: 'mins', header: 'Response', width: 110, render: (r) => <span className="text-[12px] tnum text-ink-3">{r.close_minutes != null ? `${r.close_minutes}m` : '—'}</span> },
            { key: 'when', header: 'Date', width: 120, render: (r) => <span className="text-[12px] text-ink-3">{dateOnly(r.created_at)}</span> },
          ]}
          rows={reports} rowKey={(r) => r.id}
          emptyIcon={FileText} emptyTitle="No reports" emptyMessage="This player has not appeared in any report." />
      </Section>

      {/* Assets */}
      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <Card>
          <CardHeader icon={Car} title="Vehicles" subtitle={`${vehicles.length} registered`} />
          {vehicles.length === 0
            ? <EmptyState icon={Car} title="No vehicles" message="No vehicles registered to this licence." />
            : (
              <CardBody className="flex flex-col gap-1.5 max-h-72 overflow-y-auto">
                {vehicles.map((v) => (
                  <div key={v.plate} className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-2.5 py-1.5">
                    <span className="rounded-md border border-warning/35 bg-warning-soft px-1.5 py-0.5 text-[10.5px] font-bold mono text-warning">{v.plate}</span>
                    <span className="text-[12.5px] text-ink truncate flex-1">{v.model || 'unknown model'}</span>
                    <Badge tone={v.stored ? 'success' : 'neutral'}>{v.stored ? 'stored' : 'out'}</Badge>
                  </div>
                ))}
              </CardBody>
            )}
        </Card>

        <Card>
          <CardHeader icon={Home} title="Property & Finances" subtitle={`${properties.length} properties · ${s.unpaidBills} unpaid bills`} />
          <CardBody className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2">
              <Mini label="Properties" value={properties.length} />
              <Mini label="Unpaid total" value={money(s.unpaidTotal)} tone={s.unpaidTotal > 0 ? 'danger' : undefined} />
            </div>
            {properties.length > 0 && (
              <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto">
                {properties.map((p, i) => (
                  <div key={i} className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-2.5 py-1.5">
                    <Home className="size-3.5 text-ink-3 shrink-0" />
                    <span className="text-[12.5px] text-ink truncate flex-1">{p.name}</span>
                    <span className="text-[11.5px] tnum text-ink-3">{money(p.price)}</span>
                  </div>
                ))}
              </div>
            )}
            {phones.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1 border-t border-line">
                {phones.map((p) => (
                  <Badge key={p.id} tone="accent"><Smartphone className="size-3" />{p.phone_number}</Badge>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      <Section icon={CreditCard} title="Recent Bills" count={bills.length}>
        <DataTable
          columns={[
            { key: 'label', header: 'Bill', render: (b) => <span className="text-[13px] text-ink">{b.label || '—'}</span> },
            { key: 'sender', header: 'From', width: 150, render: (b) => <span className="text-[12.5px] text-ink-2">{b.sender || '—'}</span> },
            { key: 'amount', header: 'Amount', width: 120, align: 'right', render: (b) => <span className="text-[12.5px] tnum text-ink">{money(b.amount)}</span> },
            { key: 'paid', header: 'Paid', width: 90, render: (b) => <Badge tone={b.paid ? 'success' : 'danger'}>{b.paid ? 'paid' : 'unpaid'}</Badge> },
            { key: 'date', header: 'Date', width: 120, render: (b) => <span className="text-[12px] text-ink-3">{dateOnly(b.date)}</span> },
          ]}
          rows={bills} rowKey={(b) => b.id}
          emptyIcon={CreditCard} emptyTitle="No bills" emptyMessage="No billing records for this licence." />
      </Section>

      <Section icon={ShieldAlert} title="Staff Actions on This Player" count={staffActions.length} subtitle="From the panel audit log">
        <DataTable
          columns={[
            { key: 'action', header: 'Action', render: (a) => <span className="text-[13px] text-ink">{a.action}</span> },
            { key: 'by', header: 'Staff', width: 150, render: (a) => <span className="text-[12.5px] text-ink-2">{a.performed_by}</span> },
            { key: 'when', header: 'When', width: 140, render: (a) => <span className="text-[12px] text-ink-3">{relativeTime(a.created_at)}</span> },
          ]}
          rows={staffActions} rowKey={(a) => a.id}
          emptyIcon={ShieldAlert} emptyTitle="No staff actions" emptyMessage="No panel action has targeted this licence." />
      </Section>
    </div>
  )
}

/* ── Small presentational helpers ───────────────────────────────────── */

function Section({ icon, title, subtitle, count, children }) {
  return (
    <Card className="mb-4 overflow-hidden p-0">
      <CardHeader icon={icon} title={title} subtitle={subtitle} aside={<Badge tone="neutral">{count}</Badge>} />
      {children}
    </Card>
  )
}

function Detail({ label, value, mono = false, span = false }) {
  return (
    <div className={cn('min-w-0', span && 'sm:col-span-2 lg:col-span-4')}>
      <div className="text-[11px] text-ink-3 mb-0.5">{label}</div>
      <div className={cn('text-[13px] text-ink break-words', mono && 'mono text-[12px]')}>{value}</div>
    </div>
  )
}

function Mini({ label, value, tone }) {
  return (
    <div className="rounded-lg border border-line bg-surface-2 px-3 py-2">
      <div className={cn('text-[17px] font-bold tnum leading-tight', tone === 'danger' ? 'text-danger' : 'text-ink')}>{value}</div>
      <div className="text-[11px] text-ink-3">{label}</div>
    </div>
  )
}
