import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Archive, ArchiveRestore, Copy, MoreHorizontal, Pencil, Settings2 } from 'lucide-react'
import type { Result } from '@/domain/result'
import type { Tournament } from '@/domain/types'
import { useApp } from '@/store/useApp'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Menu, type MenuItem } from '@/components/ui/Menu'

/** Executa uma ação do store e mostra o toast de sucesso/erro. Retorna se deu certo. */
export function runAction<T>(result: Result<T>, title: string, description?: string): result is { ok: true; value: T } {
  const { toast } = useApp.getState()
  if (result.ok) toast({ kind: 'success', title, description })
  else toast({ kind: 'error', title: 'Não foi possível concluir', description: result.error })
  return result.ok
}

/** Remove acentos e caixa para busca. */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Confirmações compartilhadas: duplicar, arquivar (com motivo) e reativar. */
export function useTournamentLifecycle(t: Tournament | undefined, opts: { openAfterDuplicate?: boolean } = {}) {
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<'archive' | 'restore' | 'duplicate' | null>(null)

  const close = () => setDialog(null)
  const archived = Boolean(t?.deletedAt)

  const items: MenuItem[] = t
    ? [
        { label: 'Editar', icon: Pencil, to: `/admin/campeonatos/${t.id}/editar`, disabled: archived },
        { label: 'Duplicar', icon: Copy, onSelect: () => setDialog('duplicate'), description: 'Cria um rascunho com a mesma configuração' },
        archived
          ? { label: 'Reativar', icon: ArchiveRestore, onSelect: () => setDialog('restore'), separatorBefore: true }
          : { label: 'Apagar (arquivar)', icon: Archive, onSelect: () => setDialog('archive'), destructive: true, separatorBefore: true },
      ]
    : []

  const dialogs: ReactNode = t ? (
    <>
      <ConfirmDialog
        open={dialog === 'duplicate'}
        onClose={close}
        onConfirm={() => {
          close()
          const r = useApp.getState().adminDuplicateTournament(t.id)
          if (runAction(r, 'Campeonato duplicado', 'Uma cópia foi criada como rascunho.') && opts.openAfterDuplicate !== false) {
            navigate(`/admin/campeonatos/${r.value}`)
          }
        }}
        title={`Duplicar ${t.name}?`}
        description="Será criado um novo campeonato em rascunho com as mesmas regras, datas e estágios. Inscrições e partidas não são copiadas."
        confirmLabel="Duplicar"
        variant="primary"
        icon={Copy}
      />
      <ConfirmDialog
        open={dialog === 'archive'}
        onClose={close}
        onConfirm={(reason) => {
          close()
          runAction(
            useApp.getState().adminDeleteTournament(t.id, reason),
            'Campeonato arquivado',
            'Ele foi para "Competições arquivadas" e pode ser reativado a qualquer momento.',
          )
        }}
        title={`Apagar ${t.name}?`}
        description='O campeonato sai das listas públicas e vai para "Competições arquivadas". Nada é perdido: um admin pode reativá-lo depois.'
        confirmLabel="Arquivar campeonato"
        icon={Archive}
        reason={{ label: 'Motivo', placeholder: 'Ex.: criado em duplicidade', hint: 'Fica registrado na auditoria.', minLength: 5 }}
      />
      <ConfirmDialog
        open={dialog === 'restore'}
        onClose={close}
        onConfirm={() => {
          close()
          runAction(useApp.getState().adminRestoreTournament(t.id), 'Campeonato reativado', 'Ele voltou para as listas com o status anterior.')
        }}
        title={`Reativar ${t.name}?`}
        description="O campeonato volta a aparecer nas listas com o mesmo status que tinha antes de ser arquivado."
        confirmLabel="Reativar"
        variant="success"
        icon={ArchiveRestore}
        iconTone="success"
      />
    </>
  ) : null

  return { items, dialogs, openDialog: setDialog }
}

export function TournamentActionsMenu({ items, name, withManage }: { items: MenuItem[]; name: string; withManage?: string }) {
  const all: MenuItem[] = withManage ? [{ label: 'Gerenciar', icon: Settings2, to: withManage }, ...items] : items
  return (
    <Menu
      items={all}
      label={`Ações de ${name}`}
      trigger={(p) => (
        <button
          {...p}
          type="button"
          aria-label={`Ações de ${name}`}
          className="grid size-11 shrink-0 place-items-center rounded-xl text-fg-muted ring-1 ring-inset ring-line hover:bg-white/5 hover:text-fg"
        >
          <MoreHorizontal className="size-5" aria-hidden />
        </button>
      )}
    />
  )
}
