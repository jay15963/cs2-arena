import { useState, type FormEvent } from 'react'
import { Megaphone, Send, UserPlus } from 'lucide-react'
import type { FreeAgentPost, ID, PlayerPosition } from '@/domain/types'
import type { Result } from '@/domain/result'
import { useApp } from '@/store/useApp'
import { useInvitableUsers, useTeam } from '@/store/selectors'
import { Button } from '@/components/ui/Button'
import { ResponsiveSheet, SheetError } from '@/components/ui/ResponsiveSheet'
import { Field, Input, Textarea, SearchInput, Select } from '@/components/ui/forms'
import { FilterChip, GcChip } from '@/components/ui/Badge'
import { PlayerAvatar } from '@/components/shared/PlayerAvatar'
import { PositionBadges } from '@/components/shared/PositionBadges'
import { cn } from '@/lib/cn'
import { GC_LEVEL_MAX, GC_LEVEL_MIN, POSITIONS, positionLabel } from '@/lib/labels'

/** Mostra o toast de sucesso/erro de uma ação do store e devolve se deu certo. */
export function notify<T>(res: Result<T>, title: string, description?: string): res is { ok: true; value: T } {
  const { toast } = useApp.getState()
  if (res.ok) toast({ kind: 'success', title, description })
  else toast({ kind: 'error', title: 'Não foi possível concluir', description: res.error })
  return res.ok
}

export const GC_LEVEL_OPTIONS = Array.from({ length: GC_LEVEL_MAX - GC_LEVEL_MIN + 1 }, (_, i) => {
  const v = String(GC_LEVEL_MIN + i)
  return { value: v, label: `GC ${v}` }
})

/* ───────────── Convidar jogador ───────────── */

export function InviteSheet({ open, onClose, teamId, presetUserId }: { open: boolean; onClose: () => void; teamId: ID; presetUserId?: ID }) {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<ID | null>(presetUserId ?? null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState<string | null>(null)
  const users = useInvitableUsers(teamId, search)
  const presetUser = useApp((s) => (presetUserId ? s.db.users[presetUserId] : undefined))
  const team = useTeam(teamId)

  const close = () => {
    setSearch('')
    setSelected(presetUserId ?? null)
    setMessage('')
    setError(null)
    onClose()
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!selected) return setError('Escolha um jogador para convidar.')
    const res = useApp.getState().inviteToTeam(teamId, selected, message.trim() || undefined)
    if (!res.ok) return setError(res.error)
    const nick = useApp.getState().db.users[selected]?.nickname ?? 'Jogador'
    notify(res, 'Convite enviado', `${nick} recebeu o convite para ${team?.name ?? 'o time'}.`)
    close()
  }

  return (
    <ResponsiveSheet
      open={open}
      onClose={close}
      title="Convidar jogador"
      description="Apenas jogadores sem time aparecem na busca."
      icon={UserPlus}
      onSubmit={submit}
      dirty={!!message || (!!selected && !presetUserId)}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" icon={Send} disabled={!selected}>
            Enviar convite
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {presetUser ? (
          <div className="flex items-center gap-3 rounded-xl bg-white/4 p-3 ring-1 ring-line">
            <PlayerAvatar user={presetUser} size={40} />
            <div className="min-w-0">
              <p className="truncate font-semibold text-fg">{presetUser.nickname}</p>
              <PositionBadges positions={presetUser.positions} max={3} />
            </div>
            <GcChip level={presetUser.gcLevel} className="ml-auto" />
          </div>
        ) : (
          <>
            <SearchInput value={search} onChange={setSearch} label="Buscar jogador" placeholder="Buscar por nick ou nome…" />
            <ul className="max-h-72 space-y-1 overflow-y-auto" role="listbox" aria-label="Jogadores sem time">
              {users.length === 0 && <li className="px-2 py-6 text-center text-sm text-fg-muted">Nenhum jogador sem time encontrado.</li>}
              {users.slice(0, 40).map((u) => (
                <li key={u.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected === u.id}
                    onClick={() => setSelected(u.id)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-white/5',
                      selected === u.id && 'bg-brand/10 ring-1 ring-inset ring-brand/50',
                    )}
                  >
                    <PlayerAvatar user={u} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-fg">{u.nickname}</span>
                      <span className="block truncate text-xs text-fg-muted">
                        {u.positions.map((p) => positionLabel[p]).join(' · ') || 'Sem posição definida'}
                        {u.state ? ` · ${u.state}` : ''}
                      </span>
                    </span>
                    <GcChip level={u.gcLevel} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <Field label="Mensagem" optional>
          <Textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={280} showCount rows={3} placeholder="Conte por que quer esse jogador no time." />
        </Field>
        {error && <SheetError>{error}</SheetError>}
      </div>
    </ResponsiveSheet>
  )
}

/* ───────────── Pedir para entrar ───────────── */

export function JoinRequestSheet({ open, onClose, teamId }: { open: boolean; onClose: () => void; teamId: ID | null }) {
  const team = useTeam(teamId)
  const [message, setMessage] = useState('')
  const [error, setError] = useState<string | null>(null)
  const close = () => {
    setMessage('')
    setError(null)
    onClose()
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!teamId) return
    const res = useApp.getState().requestToJoin(teamId, message.trim() || undefined)
    if (!res.ok) return setError(res.error)
    notify(res, 'Pedido enviado', `O capitão de ${team?.name ?? 'o time'} vai analisar seu pedido.`)
    close()
  }
  return (
    <ResponsiveSheet
      open={open}
      onClose={close}
      title={team ? `Pedir para entrar em ${team.name}` : 'Pedir para entrar'}
      description="O capitão recebe uma notificação e pode aceitar ou recusar."
      icon={UserPlus}
      onSubmit={submit}
      dirty={!!message}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" icon={Send}>
            Enviar pedido
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Mensagem" optional>
          <Textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={280} showCount rows={4} placeholder="Suas posições, horários e experiência." />
        </Field>
        {error && <SheetError>{error}</SheetError>}
      </div>
    </ResponsiveSheet>
  )
}

/* ───────────── Anúncio LFT / LFP ───────────── */

export function PostSheet({
  open,
  onClose,
  kind,
  teamId,
  existing,
}: {
  open: boolean
  onClose: () => void
  kind: FreeAgentPost['kind']
  teamId?: ID
  existing?: FreeAgentPost
}) {
  const [positions, setPositions] = useState<PlayerPosition[]>(existing?.positions ?? [])
  const [minGc, setMinGc] = useState(existing?.minGcLevel ? String(existing.minGcLevel) : '')
  const [availability, setAvailability] = useState(existing?.availability ?? '')
  const [message, setMessage] = useState(existing?.message ?? '')
  const [error, setError] = useState<string | null>(null)

  const close = () => {
    setError(null)
    onClose()
  }
  const toggle = (p: PlayerPosition) => setPositions((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!positions.length) return setError('Escolha ao menos uma posição.')
    if (!message.trim()) return setError('Escreva uma mensagem para o anúncio.')
    const res = useApp.getState().upsertFreeAgentPost({
      id: existing?.id,
      kind,
      teamId: kind === 'lfp' ? teamId : undefined,
      positions,
      minGcLevel: kind === 'lfp' && minGc ? Number(minGc) : undefined,
      availability: availability.trim(),
      message: message.trim(),
    })
    if (!res.ok) return setError(res.error)
    notify(res, existing ? 'Anúncio atualizado' : 'Anúncio publicado', 'Ele já aparece no mural de free agents.')
    close()
  }

  return (
    <ResponsiveSheet
      open={open}
      onClose={close}
      title={kind === 'lft' ? 'Anúncio: procuro time' : 'Anúncio: time recrutando'}
      description={kind === 'lft' ? 'Mostre suas posições e horários para os capitães.' : 'Diga quais posições o time procura.'}
      icon={Megaphone}
      onSubmit={submit}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" icon={Megaphone}>
            {existing ? 'Salvar anúncio' : 'Publicar anúncio'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-fg">{kind === 'lft' ? 'Suas posições' : 'Posições procuradas'}</legend>
          <div className="flex flex-wrap gap-2">
            {POSITIONS.map((p) => (
              <FilterChip key={p} pressed={positions.includes(p)} onClick={() => toggle(p)}>
                {positionLabel[p]}
              </FilterChip>
            ))}
          </div>
        </fieldset>
        {kind === 'lfp' && (
          <Field label="Nível GC mínimo" optional>
            <Select value={minGc} onChange={(e) => setMinGc(e.target.value)} placeholder="Qualquer nível" options={GC_LEVEL_OPTIONS} />
          </Field>
        )}
        <Field label="Disponibilidade" hint='Ex.: "Seg–Sex 20h–00h"'>
          <Input value={availability} onChange={(e) => setAvailability(e.target.value)} maxLength={80} placeholder="Dias e horários" />
        </Field>
        <Field label="Mensagem" required>
          <Textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={400} showCount rows={4} />
        </Field>
        {error && <SheetError>{error}</SheetError>}
      </div>
    </ResponsiveSheet>
  )
}
