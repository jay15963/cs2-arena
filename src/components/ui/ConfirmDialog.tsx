import { useEffect, useId, useState, type ReactNode } from 'react'
import { TriangleAlert, type LucideIcon } from 'lucide-react'
import type { Tone } from '@/lib/tones'
import { Button, type ButtonVariant } from './Button'
import { ResponsiveSheet, SheetError } from './ResponsiveSheet'
import { Textarea } from './forms/Textarea'
import { Field } from './forms/Field'

export interface ConfirmDialogProps {
  open: boolean
  onClose: () => void
  /** Recebe o motivo quando `reason` está ligado. Pode ser assíncrono. */
  onConfirm: (reason: string) => void | Promise<void>
  title: ReactNode
  /** A consequência por extenso ("A partida será dada como W.O. para FNX…"). */
  description?: ReactNode
  /** O verbo da ação, nunca "OK" ("Arquivar campeonato"). */
  confirmLabel: string
  cancelLabel?: string
  /** `danger` (padrão) para destrutivas. */
  variant?: Extract<ButtonVariant, 'danger' | 'primary' | 'success'>
  icon?: LucideIcon
  iconTone?: Tone
  /** Motivo obrigatório (ex.: arquivar campeonato). */
  reason?: { label: string; placeholder?: string; hint?: string; minLength?: number }
  loading?: boolean
  /** Erro vindo da ação (mostrado inline, não em toast). */
  error?: string | null
  children?: ReactNode
}

/**
 * Confirmação `sm` (DESIGN §5.14): ícone em squircle, consequência por extenso, botão com o verbo.
 * Foco inicial no botão menos destrutivo.
 */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancelar',
  variant = 'danger',
  icon = TriangleAlert,
  iconTone,
  reason,
  loading,
  error,
  children,
}: ConfirmDialogProps) {
  const [text, setText] = useState('')
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const formId = useId()

  useEffect(() => {
    if (open) {
      setText('')
      setTouched(false)
    }
  }, [open])

  const min = reason?.minLength ?? 3
  const reasonError = reason && touched && text.trim().length < min ? `Informe o motivo (mínimo de ${min} caracteres).` : null

  const submit = async () => {
    if (reason && text.trim().length < min) {
      setTouched(true)
      document.getElementById(`${formId}-reason`)?.focus()
      return
    }
    try {
      setBusy(true)
      await onConfirm(text.trim())
    } finally {
      setBusy(false)
    }
  }

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      size="sm"
      title={title}
      description={description}
      icon={icon}
      iconTone={iconTone ?? (variant === 'danger' ? 'loss' : variant === 'success' ? 'success' : 'brand')}
      dirty={!!reason && text.trim().length > 0}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} data-autofocus={reason ? undefined : ''}>
            {cancelLabel}
          </Button>
          <Button variant={variant} onClick={submit} loading={loading || busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
      {reason && (
        <Field label={reason.label} hint={reason.hint} error={reasonError} required id={`${formId}-reason`} className="mt-1">
          <Textarea
            value={text}
            placeholder={reason.placeholder}
            onChange={(e) => setText(e.target.value)}
            onBlur={() => setTouched(true)}
            data-autofocus=""
            rows={3}
          />
        </Field>
      )}
      <SheetError className="mt-3">{error}</SheetError>
    </ResponsiveSheet>
  )
}
