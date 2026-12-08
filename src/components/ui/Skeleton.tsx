import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

/** Bloco com shimmer (estático com movimento reduzido). Use só no Suspense de rotas lazy e em imagens externas. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn('skeleton block', className)} />
}

const widths = ['w-[60%]', 'w-[40%]', 'w-[80%]']
export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <span aria-hidden className={cn('grid gap-2', className)}>
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} className={cn('skeleton block h-3 rounded', widths[i % widths.length])} />
      ))}
    </span>
  )
}

export const SkeletonMatchRow = ({ className }: { className?: string }) => (
  <div className="@container">
    <Skeleton className={cn('h-16 rounded-xl @md:h-14', className)} />
  </div>
)
export const SkeletonMatchCard = ({ className }: { className?: string }) => <Skeleton className={cn('h-[148px] rounded-2xl', className)} />
export const SkeletonRankingRow = ({ className }: { className?: string }) => <Skeleton className={cn('h-16 rounded-2xl', className)} />
export const SkeletonCircle = ({ className }: { className?: string }) => <Skeleton className={cn('size-16 rounded-full', className)} />

/** Região carregando: `aria-busy` + texto para leitores de tela. */
export function LoadingRegion({ label = 'Carregando…', className, children }: { label?: string; className?: string; children: ReactNode }) {
  return (
    <div aria-busy="true" className={className}>
      <span className="sr-only" role="status">
        {label}
      </span>
      {children}
    </div>
  )
}

/** Esqueleto de página: título + 3 cards (fallback de rotas lazy). */
export function PageSkeleton({ className }: { className?: string }) {
  return (
    <LoadingRegion className={cn('space-y-6', className)}>
      <div className="space-y-2">
        <Skeleton className="h-8 w-48 rounded-lg" />
        <Skeleton className="h-4 w-72 max-w-full rounded" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-3">
        <SkeletonMatchCard />
        <SkeletonMatchCard />
        <SkeletonMatchCard className="hidden sm:block" />
      </div>
      <div className="space-y-2">
        <SkeletonRankingRow />
        <SkeletonRankingRow />
        <SkeletonRankingRow />
      </div>
    </LoadingRegion>
  )
}
