import { Fragment } from 'react'
import type { Stage } from '@/domain/types'
import { FormatChip, Tag } from '@/components/ui/Badge'
import { cn } from '@/lib/cn'
import { stageSummaryParts, stageSummaryText, type StageSummaryOptions } from './labels'

export interface StageSummaryProps extends StageSummaryOptions {
  stage: Stage
  /** `text`: linha "16 times · Suíço · MD1 · 8 avançam". `chips`: formato com ícone e dados em chips neutros. */
  variant?: 'text' | 'chips'
  className?: string
}

/** Resumo de um estágio em uma linha ou em chips, com MD explicado por `<abbr>`. */
export function StageSummary({ stage, variant = 'text', className, ...options }: StageSummaryProps) {
  const parts = stageSummaryParts(stage, options)

  if (variant === 'chips') {
    return (
      <div className={cn('min-w-0', className)}>
        <p className="sr-only">{stageSummaryText(stage, options)}</p>
        <ul aria-hidden className="flex flex-wrap items-center gap-1.5">
          {parts.map((p, i) => (
            <li key={`${p.key}-${i}`} className="flex">
              {p.key === 'format' ? (
                <FormatChip format={stage.format} size="sm" />
              ) : (
                <Tag tone="neutral" size="sm" title={p.title}>
                  {p.text}
                </Tag>
              )}
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <p className={cn('text-sm text-fg-muted', className)}>
      {parts.map((p, i) => (
        <Fragment key={`${p.key}-${i}`}>
          {i > 0 && (
            <span aria-hidden className="mx-1.5 text-fg-faint">
              ·
            </span>
          )}
          {p.title ? (
            <abbr title={p.title} className="no-underline">
              {p.text}
            </abbr>
          ) : (
            <span>{p.text}</span>
          )}
        </Fragment>
      ))}
    </p>
  )
}
