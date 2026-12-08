import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  Gavel,
  Layers,
  LifeBuoy,
  ScrollText,
  Server,
  Shield,
  Swords,
  Trophy,
  User as UserIcon,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { AuditLogEntry } from '@/domain/types'
import { useApp } from '@/store/useApp'
import { useAuditLog, useUsersById } from '@/store/selectors'
import { Card, EmptyState, Field, SearchInput, Select, Tag } from '@/components/ui'
import { PageHeader, PlayerAvatar } from '@/components/shared'
import { auditTargetLabel, dayKey, formatDayHeading, formatTime, type Tone } from '@/lib'

type TargetType = AuditLogEntry['targetType']

const targetIcon: Record<TargetType, LucideIcon> = {
  tournament: Trophy,
  stage: Layers,
  match: Swords,
  team: Users,
  user: UserIcon,
  dispute: Gavel,
  ticket: LifeBuoy,
  system: Server,
}

function actionTone(action: string): Tone {
  if (/delete|ban|disband|remove|cancel/.test(action)) return 'loss'
  if (/restore|resolve|approve|finish|create/.test(action)) return 'success'
  if (/dispute|walkover/.test(action)) return 'dispute'
  return 'neutral'
}

export default function AdminAuditPage() {
  const [targetType, setTargetType] = useState<TargetType | ''>('')
  const [action, setAction] = useState('')
  const [search, setSearch] = useState('')
  const all = useAuditLog()
  const entries = useAuditLog({ targetType: targetType || undefined, search: search.trim() || undefined })
  const users = useUsersById()
  const stages = useApp((s) => s.db.stages)

  const actions = useMemo(() => [...new Set(all.map((e) => e.action))].sort(), [all])
  const visible = useMemo(() => (action ? entries.filter((e) => e.action === action) : entries), [entries, action])

  const groups = useMemo(() => {
    const map = new Map<string, AuditLogEntry[]>()
    for (const e of visible) {
      const k = dayKey(e.at)
      const list = map.get(k)
      if (list) list.push(e)
      else map.set(k, [e])
    }
    return [...map.entries()]
  }, [visible])

  function targetHref(e: AuditLogEntry): string | null {
    switch (e.targetType) {
      case 'tournament':
        return `/admin/campeonatos/${e.targetId}`
      case 'stage': {
        const st = stages[e.targetId]
        return st ? `/admin/campeonatos/${st.tournamentId}` : null
      }
      case 'match':
        return `/partidas/${e.targetId}`
      case 'team':
        return `/times/${e.targetId}`
      case 'user':
        return `/jogadores/${e.targetId}`
      case 'dispute':
        return `/admin/disputas/${e.targetId}`
      case 'ticket':
        return '/admin/suporte'
      default:
        return null
    }
  }

  return (
    <>
      <PageHeader title="Auditoria" description="Registro de todas as ações administrativas" admin />

      <Card className="mb-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <SearchInput value={search} onChange={setSearch} label="Buscar no log" placeholder="Buscar por descrição ou ação…" wrapperClassName="sm:col-span-2 lg:col-span-1" />
          <Field label="Tipo de alvo" labelHidden>
            <Select
              value={targetType}
              onChange={(e) => setTargetType(e.target.value as TargetType | '')}
              options={[
                { value: '', label: 'Todos os alvos' },
                ...(Object.keys(auditTargetLabel) as TargetType[]).map((t) => ({ value: t, label: auditTargetLabel[t] })),
              ]}
            />
          </Field>
          <Field label="Ação" labelHidden>
            <Select value={action} onChange={(e) => setAction(e.target.value)} options={[{ value: '', label: 'Todas as ações' }, ...actions.map((a) => ({ value: a, label: a }))]} />
          </Field>
        </div>
        <p className="mt-3 text-xs text-fg-muted" aria-live="polite">
          {visible.length} de {all.length} registros
        </p>
      </Card>

      {visible.length === 0 ? (
        <EmptyState icon={ScrollText} title="Nenhum registro encontrado" description="Ajuste os filtros ou a busca." />
      ) : (
        <div className="flex flex-col gap-6">
          {groups.map(([day, list]) => (
            <section key={day} aria-label={formatDayHeading(list[0].at)}>
              <h2 className="mb-2 font-heading text-xs font-bold tracking-wider text-fg-muted uppercase">{formatDayHeading(list[0].at)}</h2>
              <Card padding="none">
                <ol className="divide-y divide-line">
                  {list.map((e) => {
                    const Icon = targetIcon[e.targetType]
                    const actor = users[e.actorId]
                    const href = targetHref(e)
                    return (
                      <li key={e.id} className="flex gap-3 px-4 py-3">
                        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-white/5 text-fg-muted ring-1 ring-line">
                          <Icon className="size-4" aria-hidden />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm text-fg break-words">{e.summary}</p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted">
                            <Tag size="sm" tone={actionTone(e.action)}>
                              <code className="font-mono">{e.action}</code>
                            </Tag>
                            {href ? (
                              <Link to={href} className="font-semibold text-brand-soft hover:underline">
                                {auditTargetLabel[e.targetType]}
                              </Link>
                            ) : (
                              <span>{auditTargetLabel[e.targetType]}</span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              {actor ? <PlayerAvatar user={actor} size={16} /> : <Shield className="size-3.5" aria-hidden />}
                              {actor?.nickname ?? 'Sistema'}
                            </span>
                            <time dateTime={e.at} className="ml-auto tabular-nums">
                              {formatTime(e.at)}
                            </time>
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </Card>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
