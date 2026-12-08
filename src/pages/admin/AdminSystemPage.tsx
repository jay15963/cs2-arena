import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { Clock, Database as DatabaseIcon, Download, HardDrive, Info, RotateCcw, Trophy, Upload, Users, Swords, TriangleAlert, Shield } from 'lucide-react'
import { PageHeader } from '@/components/shared'
import { Button, Card, CardHeader, ConfirmDialog, Field, Input, ResponsiveSheet, StatCard, StatGrid } from '@/components/ui'
import { STORAGE_KEY, useApp } from '@/store/useApp'
import { formatBytes, notifyResult } from '@/features/admin-people/notify'
import { formatNumber } from '@/lib/format'

const RESET_WORD = 'RESETAR'

function readStorageSize(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw ? raw.length * 2 : 0
  } catch {
    return 0
  }
}

export default function AdminSystemPage() {
  const db = useApp((s) => s.db)
  const fileRef = useRef<HTMLInputElement>(null)
  const [pendingImport, setPendingImport] = useState<{ name: string; text: string } | null>(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetWord, setResetWord] = useState('')
  // recalcula quando o banco muda (o persist grava de forma síncrona)
  const storageBytes = useMemo(() => (db ? readStorageSize() : 0), [db])

  const counts = [
    { label: 'Usuários', value: Object.keys(db.users).length, icon: Users },
    { label: 'Times', value: Object.keys(db.teams).length, icon: Shield },
    { label: 'Campeonatos', value: Object.keys(db.tournaments).length, icon: Trophy },
    { label: 'Partidas', value: Object.keys(db.matches).length, icon: Swords },
  ]
  const details: [string, number][] = [
    ['Estágios', Object.keys(db.stages).length],
    ['Inscrições', Object.keys(db.registrations).length],
    ['Disputas', Object.keys(db.disputes).length],
    ['Tickets de suporte', Object.keys(db.tickets).length],
    ['Convites', Object.keys(db.invites).length],
    ['Pedidos para entrar', Object.keys(db.joinRequests).length],
    ['Anúncios free agent', Object.keys(db.freeAgentPosts).length],
    ['Temporadas', Object.keys(db.seasons).length],
    ['Notificações', Object.keys(db.notifications).length],
    ['Registros de auditoria', db.audit.length],
  ]

  function processNow() {
    useApp.getState().processDeadlines(new Date())
    useApp.getState().toast({
      kind: 'success',
      title: 'Prazos processados',
      description: 'Check-ins abertos, W.O. aplicados e placares vencidos auto-confirmados.',
    })
  }

  function exportJson() {
    const json = useApp.getState().exportDb()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
    a.href = url
    a.download = `cs2-arena-${stamp}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    useApp.getState().toast({ kind: 'success', title: 'Exportação pronta', description: `${a.download} (${formatBytes(blob.size)})` })
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      setPendingImport({ name: file.name, text })
    } catch {
      useApp.getState().toast({ kind: 'error', title: 'Não foi possível ler o arquivo', description: file.name })
    }
  }

  function closeReset() {
    setResetOpen(false)
    setResetWord('')
  }

  return (
    <>
      <PageHeader title="Sistema" description="Dados de demonstração, prazos e backup" admin />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <Card>
            <CardHeader title="Prazos automáticos" />
            <p className="mb-4 text-sm text-fg-muted">
              O app processa prazos a cada minuto. Use o botão para rodar agora: abre check-ins, aplica W.O. em quem não fez check-in e
              auto-confirma placares cujo prazo de confirmação venceu. É seguro rodar várias vezes.
            </p>
            <Button variant="primary" icon={Clock} onClick={processNow}>
              Processar prazos agora
            </Button>
          </Card>

          <Card>
            <CardHeader title="Backup dos dados" />
            <p className="mb-4 text-sm text-fg-muted">
              Exporte todo o banco local para um arquivo JSON ou importe um backup. Importar substitui todos os dados atuais deste navegador.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" icon={Download} onClick={exportJson}>
                Exportar JSON
              </Button>
              <Button variant="secondary" icon={Upload} onClick={() => fileRef.current?.click()}>
                Importar JSON
              </Button>
              <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-hidden onChange={onFile} />
            </div>
          </Card>

          <Card className="ring-1 ring-inset ring-loss/30">
            <CardHeader title="Zona de perigo" />
            <p className="mb-4 text-sm text-fg-muted">
              Resetar a demonstração apaga tudo o que foi criado neste navegador (times, inscrições, resultados, tickets) e recarrega os dados
              de exemplo. Não dá para desfazer — exporte um backup antes se quiser guardar algo.
            </p>
            <Button variant="danger" icon={RotateCcw} onClick={() => setResetOpen(true)}>
              Resetar demonstração
            </Button>
          </Card>
        </div>

        <Card>
          <CardHeader title="Informações" />
          <dl className="flex flex-col divide-y divide-line text-sm">
            <div className="flex items-center justify-between gap-3 py-2">
              <dt className="flex items-center gap-2 text-fg-muted">
                <Info className="size-4" aria-hidden /> Versão
              </dt>
              <dd className="font-score tabular-nums">{__APP_VERSION__}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2">
              <dt className="flex items-center gap-2 text-fg-muted">
                <HardDrive className="size-4" aria-hidden /> Armazenamento local
              </dt>
              <dd className="font-score tabular-nums">{formatBytes(storageBytes)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2">
              <dt className="flex items-center gap-2 text-fg-muted">
                <DatabaseIcon className="size-4" aria-hidden /> Esquema do banco
              </dt>
              <dd className="font-score tabular-nums">v{db.version}</dd>
            </div>
            {details.map(([label, n]) => (
              <div key={label} className="flex items-center justify-between gap-3 py-2">
                <dt className="text-fg-muted">{label}</dt>
                <dd className="font-score tabular-nums">{formatNumber(n)}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>

      <h2 className="sr-only">Contagens</h2>
      <StatGrid className="mt-4">
        {counts.map((c) => (
          <StatCard key={c.label} label={c.label} value={c.value} icon={c.icon} />
        ))}
      </StatGrid>

      <ConfirmDialog
        open={!!pendingImport}
        onClose={() => setPendingImport(null)}
        title="Importar backup?"
        description={`Os dados atuais serão substituídos pelo conteúdo de "${pendingImport?.name ?? ''}". Exporte um backup antes se quiser guardar o estado atual.`}
        confirmLabel="Importar e substituir"
        icon={Upload}
        onConfirm={() => {
          if (!pendingImport) return
          if (notifyResult(useApp.getState().importDb(pendingImport.text), 'Backup importado', pendingImport.name)) setPendingImport(null)
          else setPendingImport(null)
        }}
      />

      <ResponsiveSheet
        open={resetOpen}
        onClose={closeReset}
        size="sm"
        icon={TriangleAlert}
        iconTone="loss"
        title="Resetar demonstração?"
        description="Todos os dados deste navegador serão apagados e substituídos pelos dados de exemplo. Esta ação não pode ser desfeita."
        onSubmit={(e) => {
          e.preventDefault()
          if (resetWord.trim().toUpperCase() !== RESET_WORD) return
          useApp.getState().resetDemo()
          useApp.getState().toast({ kind: 'success', title: 'Demonstração resetada', description: 'Os dados de exemplo foram recarregados.' })
          closeReset()
        }}
        footer={
          <>
            <Button type="button" variant="ghost" onClick={closeReset}>
              Cancelar
            </Button>
            <Button type="submit" variant="danger" icon={RotateCcw} disabled={resetWord.trim().toUpperCase() !== RESET_WORD}>
              Resetar tudo
            </Button>
          </>
        }
      >
        <Field label={`Digite ${RESET_WORD} para confirmar`} required>
          <Input value={resetWord} onChange={(e) => setResetWord(e.target.value)} autoComplete="off" data-autofocus />
        </Field>
      </ResponsiveSheet>
    </>
  )
}
