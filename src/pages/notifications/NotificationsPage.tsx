import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { BellOff, CheckCheck, ChevronRight, Inbox } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ChipRail, FilterChip, NewDot } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { PageHeader } from '@/components/shared/PageHeader'
import { useApp } from '@/store/useApp'
import { useClock, useNotifications, useUnreadCount } from '@/store/selectors'
import type { Notification, NotificationType } from '@/domain/types'
import { notificationFallbackIcon, notificationMeta } from '@/lib/labels'
import { tone as toneClasses } from '@/lib/tones'
import { dayKey, formatDateTimeAccessible, formatDayHeading, formatRelative } from '@/lib/format'
import { cn } from '@/lib/cn'

type Filter = 'all' | 'unread' | 'matches' | 'team' | 'system'

const MATCH_TYPES: NotificationType[] = [
  'match_scheduled',
  'checkin_open',
  'match_ready',
  'opponent_reported',
  'result_confirmed',
  'dispute_opened',
  'dispute_resolved',
  'walkover',
]
const TEAM_TYPES: NotificationType[] = ['invite_received', 'invite_accepted', 'join_request', 'registration_approved', 'registration_rejected']

function categoryOf(type: NotificationType): 'matches' | 'team' | 'system' {
  if (MATCH_TYPES.includes(type)) return 'matches'
  if (TEAM_TYPES.includes(type)) return 'team'
  return 'system'
}

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'unread', label: 'Não lidas' },
  { value: 'matches', label: 'Partidas' },
  { value: 'team', label: 'Time' },
  { value: 'system', label: 'Sistema' },
]

export default function NotificationsPage() {
  const notifications = useNotifications()
  const unread = useUnreadCount()
  const now = useClock()
  const navigate = useNavigate()
  const markRead = useApp((s) => s.markNotificationRead)
  const markAll = useApp((s) => s.markAllNotificationsRead)
  const [filter, setFilter] = useState<Filter>('all')

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: notifications.length, unread: 0, matches: 0, team: 0, system: 0 }
    for (const n of notifications) {
      if (!n.readAt) c.unread++
      c[categoryOf(n.type)]++
    }
    return c
  }, [notifications])

  const groups = useMemo(() => {
    const list = notifications
      .filter((n) => (filter === 'all' ? true : filter === 'unread' ? !n.readAt : categoryOf(n.type) === filter))
      .slice()
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    const out: { key: string; label: string; items: Notification[] }[] = []
    for (const n of list) {
      const key = dayKey(n.createdAt)
      const last = out[out.length - 1]
      if (last && last.key === key) last.items.push(n)
      else out.push({ key, label: formatDayHeading(n.createdAt, now), items: [n] })
    }
    return out
  }, [notifications, filter, now])

  function open(n: Notification) {
    if (!n.readAt) markRead(n.id)
    if (n.href) navigate(n.href)
  }

  function readAll() {
    markAll()
    useApp.getState().toast({ kind: 'success', title: 'Tudo em dia', description: 'Todas as notificações foram marcadas como lidas.' })
  }

  return (
    <>
      <PageHeader
        title="Notificações"
        description={unread ? `Você tem ${unread} ${unread === 1 ? 'notificação não lida' : 'notificações não lidas'}` : 'Avisos de partidas, convites e resultados'}
        actions={
          <Button icon={CheckCheck} onClick={readAll} disabled={!unread}>
            Marcar todas como lidas
          </Button>
        }
      />

      <ChipRail label="Filtrar notificações" className="mb-5">
        {FILTERS.map((f) => (
          <FilterChip key={f.value} pressed={filter === f.value} count={f.value === 'all' ? undefined : counts[f.value]} onClick={() => setFilter(f.value)}>
            {f.label}
          </FilterChip>
        ))}
      </ChipRail>

      {groups.length === 0 ? (
        <EmptyState
          icon={notifications.length === 0 ? Inbox : BellOff}
          title={notifications.length === 0 ? 'Nenhuma notificação ainda' : filter === 'unread' ? 'Nada pendente por aqui' : 'Nada neste filtro'}
          description={
            notifications.length === 0
              ? 'Avisos de check-in, placares, convites e campeonatos vão aparecer aqui.'
              : filter === 'unread'
                ? 'Você já leu todas as suas notificações.'
                : 'Tente outro filtro para ver mais avisos.'
          }
          actions={
            filter !== 'all' && notifications.length > 0 ? (
              <Button variant="secondary" onClick={() => setFilter('all')}>
                Ver todas
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="mx-auto grid max-w-3xl gap-6">
          {groups.map((g) => (
            <section key={g.key} aria-labelledby={`dia-${g.key}`}>
              <h2 id={`dia-${g.key}`} className="mb-2 px-1 text-xs font-semibold tracking-[0.12em] text-fg-muted uppercase">
                {g.label}
              </h2>
              <Card padding="none" className="overflow-hidden">
                <ul className="divide-y divide-line">
                  {g.items.map((n) => {
                    const meta = notificationMeta[n.type]
                    const Icon = meta?.icon ?? notificationFallbackIcon
                    const isUnread = !n.readAt
                    return (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => open(n)}
                          className={cn(
                            'group flex w-full items-start gap-3 p-4 text-left transition hover:bg-white/5 focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-brand',
                            isUnread && 'bg-brand/[0.04]',
                          )}
                        >
                          <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', toneClasses[meta?.tone ?? 'neutral'])}>
                            <Icon className="size-5" aria-hidden />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className="text-xs font-medium text-fg-muted">{meta?.label ?? 'Aviso'}</span>
                              <time dateTime={n.createdAt} title={formatDateTimeAccessible(n.createdAt)} className="text-xs text-fg-subtle">
                                · {formatRelative(n.createdAt, now)}
                              </time>
                            </span>
                            <span className={cn('mt-0.5 block break-words', isUnread ? 'font-semibold text-fg' : 'font-medium text-fg-muted')}>
                              {n.title}
                            </span>
                            <span className="mt-0.5 block text-sm break-words text-fg-muted">{n.body}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-2 self-center">
                            {isUnread && (
                              <>
                                <NewDot />
                                <span className="sr-only">Não lida</span>
                              </>
                            )}
                            {n.href && <ChevronRight className="size-4 text-fg-subtle group-hover:text-fg" aria-hidden />}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </Card>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
