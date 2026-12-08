import { ExternalLink, Link2, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/cn'
import { tone } from '@/lib/tones'
import { validateMatchUrl } from '@/domain/score'
import { isGamersClubUrl, isHttpUrl } from '@/lib/match'
import { Field } from './Field'
import { Input } from './Input'

export interface GcLinkFieldProps {
  value: string
  onChange: (value: string) => void
  label?: string
  /** Erro bloqueante (vazio / sem http(s)). Use `validateGcLink` para gerar. */
  error?: string | null
  required?: boolean
  hint?: string
  id?: string
  className?: string
}

/** Validação bloqueante do link (SPEC): obrigatório e http(s), com a mesma regra que o store aplica ao salvar. */
export function validateGcLink(value: string, required = true): string | null {
  if (!value.trim()) return required ? 'Cole o link da partida na GamersClub.' : null
  const result = validateMatchUrl(value)
  return result.ok ? null : (result.error ?? 'Link inválido. Confira o endereço da partida.')
}

/**
 * Campo do link da GamersClub (DESIGN §5.23): ícone, teclado de URL, aviso não bloqueante quando o domínio não é
 * gamersclub.com.br e prévia com "Abrir".
 */
export function GcLinkField({
  value,
  onChange,
  label = 'Link da partida na GamersClub',
  error,
  required = true,
  hint = 'O link da partida é a prova em caso de disputa.',
  id,
  className,
}: GcLinkFieldProps) {
  const v = value.trim()
  const valid = isHttpUrl(v)
  const foreign = valid && !isGamersClubUrl(v)
  let host = ''
  try {
    host = valid ? new URL(v).hostname.replace(/^www\./, '') : ''
  } catch {
    host = ''
  }
  return (
    <Field label={label} error={error} required={required} hint={hint} id={id} className={className}>
      <Input
        icon={Link2}
        type="url"
        inputMode="url"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        placeholder="https://gamersclub.com.br/…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {foreign && (
        <p className={cn('mt-2 flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-xs', tone.pending)}>
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />O link não parece ser da GamersClub. Confira antes de enviar.
        </p>
      )}
      {valid && (
        <div className="mt-2 flex items-center gap-2">
          <span className={cn('inline-flex h-6 max-w-[60%] items-center rounded-md px-2 text-2xs font-semibold', tone.neutral)}>
            <span className="truncate">{host}</span>
          </span>
          <a
            href={v}
            target="_blank"
            rel="noopener noreferrer"
            className="relative inline-flex items-center gap-1 text-xs font-medium text-brand-soft hover:underline after:absolute after:-inset-2"
          >
            Abrir <ExternalLink className="size-3.5" aria-hidden />
            <span className="sr-only"> (abre em nova aba)</span>
          </a>
        </div>
      )}
    </Field>
  )
}
