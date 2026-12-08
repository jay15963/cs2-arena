import { useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Archive, Coins, MapPin, Users } from 'lucide-react'
import type { StageFormat, Tournament } from '@/domain/types'
import { cardClasses } from '@/components/ui/Card'
import { FormatChip, GcChip, Tag } from '@/components/ui/Badge'
import { TournamentStatusPill } from '@/components/ui/StatusPill'
import { Progress } from '@/components/ui/Progress'
import { CrosshairWatermark } from '@/components/ui/LogoGlyph'
import { cn } from '@/lib/cn'
import { normalizeHex, readableTextOn, mixHex } from '@/lib/color'
import { formatCurrency, formatNumber, formatOverlineDate, initials } from '@/lib/format'
import { tierLabel, tournamentDisplayStatus } from '@/lib/labels'
import type { Tone } from '@/lib/tones'

type BannerSource = Pick<Tournament, 'name' | 'bannerColors'> & Partial<Pick<Tournament, 'bannerUrl'>>

const tierTone: Record<Tournament['tier'], Tone> = {
  open: 'neutral',
  amateur: 'info',
  pro: 'highlight',
  invitational: 'brand',
}

function bannerVars(t: BannerSource): CSSProperties {
  const [c1, c2] = t.bannerColors ?? []
  return { '--c1': normalizeHex(c1) ?? '#FF9A1F', '--c2': normalizeHex(c2) ?? '#FF6B1A' } as CSSProperties
}

/**
 * Banner do campeonato (DESIGN §2.7): imagem quando houver, senão o gradiente gerado com as duas cores do
 * campeonato, hachura sutil e a mira como marca-d'água. Os filhos ficam por cima (pílulas, título do herói).
 */
export function TournamentBanner({
  tournament,
  className,
  children,
  watermark = true,
}: {
  tournament: BannerSource
  className?: string
  children?: ReactNode
  watermark?: boolean
}) {
  const [failed, setFailed] = useState(false)
  const src = tournament.bannerUrl && !failed ? tournament.bannerUrl : null
  return (
    <div className={cn('relative isolate overflow-hidden banner-generated', className)} style={bannerVars(tournament)}>
      {src && (
        <>
          <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} className="absolute inset-0 -z-10 size-full object-cover" />
          <span aria-hidden className="absolute inset-0 -z-10 bg-linear-to-b from-transparent from-40% to-surface-2" />
        </>
      )}
      {watermark && !src && <CrosshairWatermark size={200} className="-top-14 -right-10 -z-10" />}
      {children}
    </div>
  )
}

/** "Logo" gerado do campeonato (header mobile, listas admin): squircle com as cores do banner e as iniciais. */
export function TournamentMark({ tournament, size = 36, className }: { tournament: BannerSource; size?: number; className?: string }) {
  const c1 = normalizeHex(tournament.bannerColors?.[0]) ?? '#FF9A1F'
  const c2 = normalizeHex(tournament.bannerColors?.[1]) ?? '#FF6B1A'
  const words = tournament.name.replace(/#\d+/g, '').split(/\s+/).filter(Boolean)
  const text = words.length >= 2 ? `${initials(words[0] ?? '', 1)}${initials(words[1] ?? '', 1)}` : initials(tournament.name, 2)
  return (
    <span
      aria-hidden
      className={cn('relative inline-grid shrink-0 place-items-center overflow-hidden rounded-[22%] font-heading leading-none font-extrabold select-none', className)}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${c1}, ${mixHex(c2, '#000000', 0.45)})`,
        color: readableTextOn(c1),
        fontSize: size * 0.4,
        fontStretch: '75%',
        boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.25)',
      }}
    >
      {text}
      <span className="pointer-events-none absolute inset-0 rounded-[22%] ring-1 ring-white/10 ring-inset" />
    </span>
  )
}

export interface TournamentCardProps {
  tournament: Tournament
  /** Formatos dos estágios, em ordem ("Suíço → Playoffs"). */
  formats?: StageFormat[]
  /** Times inscritos (aprovados + pendentes) para a barra de vagas. */
  registeredCount?: number
  /** CTA contextual (Inscrever time, Ver chaves). Fica acima do link do card. */
  action?: ReactNode
  /** Destino (padrão: página do campeonato). */
  to?: string
  headingLevel?: 'h2' | 'h3'
  className?: string
}

/**
 * Card de campeonato (DESIGN §5.2 e B.3): banner gerado, status, tier, data no overline, formatos, prêmio e vagas.
 * Campeonatos arquivados ficam dessaturados, com a pílula "Arquivada".
 */
export function TournamentCard({ tournament: t, formats = [], registeredCount, action, to, headingLevel: H = 'h3', className }: TournamentCardProps) {
  const status = tournamentDisplayStatus(t)
  const archived = status === 'archived'
  const href = to ?? `/campeonatos/${t.id}`
  const showSlots = registeredCount != null && (status === 'registration' || status === 'registration_closed' || status === 'draft')
  const uniqueFormats = formats.filter((f, i) => formats.indexOf(f) === i)

  return (
    <article
      className={cardClasses(
        { variant: t.featured && !archived ? 'highlight' : 'base', padding: 'none', interactive: true },
        cn('flex flex-col overflow-hidden', archived && 'grayscale-[0.7]', className),
      )}
    >
      <TournamentBanner tournament={t} className="h-24 rounded-t-2xl">
        <div className="flex items-start justify-between gap-2 p-3">
          <TournamentStatusPill tournament={t} />
          <Tag tone={tierTone[t.tier]} size="sm">
            {tierLabel[t.tier]}
          </Tag>
        </div>
      </TournamentBanner>

      <div className="flex flex-1 flex-col gap-3 p-4 pt-3 lg:p-5 lg:pt-3">
        <div className="min-w-0">
          <p className="truncate text-overline text-brand-soft uppercase">
            <time dateTime={t.startsAt}>{formatOverlineDate(t.startsAt)}</time>
          </p>
          <H className="mt-1 font-heading text-h3 leading-tight text-fg">
            <Link to={href} viewTransition className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-offset-4">
              {t.name}
            </Link>
          </H>
          {t.tagline && <p className="mt-1 line-clamp-2 text-sm text-fg-muted">{t.tagline}</p>}
        </div>

        {(uniqueFormats.length > 0 || t.minGcLevel) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {uniqueFormats.map((f) => (
              <FormatChip key={f} format={f} size="sm" />
            ))}
            {t.minGcLevel ? <GcChip level={t.minGcLevel} min className="h-5 text-xs" /> : null}
          </div>
        )}

        <dl className="mt-auto grid grid-cols-2 gap-3 text-xs">
          <div className="min-w-0">
            <dt className="flex items-center gap-1 text-fg-subtle">
              <Coins className="size-3.5" aria-hidden />
              Premiação
            </dt>
            <dd className="mt-0.5 truncate font-semibold text-fg" title={t.prize}>
              {t.prize ?? (t.prizePool ? formatCurrency(t.prizePool) : 'Sem premiação')}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="flex items-center gap-1 text-fg-subtle">
              {archived ? <Archive className="size-3.5" aria-hidden /> : <MapPin className="size-3.5" aria-hidden />}
              {archived ? 'Situação' : 'Região'}
            </dt>
            <dd className="mt-0.5 truncate font-semibold text-fg">{archived ? 'Arquivado' : t.region}</dd>
          </div>
        </dl>

        {showSlots && (
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1 text-fg-subtle">
                <Users className="size-3.5" aria-hidden />
                Vagas
              </span>
              <span className="font-semibold text-fg tabular-nums">
                {formatNumber(Math.min(registeredCount, t.maxTeams))}/{formatNumber(t.maxTeams)}
              </span>
            </div>
            <Progress
              value={Math.min(registeredCount, t.maxTeams)}
              max={t.maxTeams}
              label={`Vagas preenchidas em ${t.name}`}
              valueText={`${registeredCount} de ${t.maxTeams} times`}
              tone={registeredCount >= t.maxTeams ? 'loss' : 'brand'}
              size="sm"
            />
          </div>
        )}

        {action && <div className="relative z-10">{action}</div>}
      </div>
    </article>
  )
}
