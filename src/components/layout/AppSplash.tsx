import { LogoGlyph } from '@/components/ui/LogoGlyph'

/** Tela de abertura enquanto o primeiro chunk carrega (mesmo fundo do manifest: sem piscar). */
export function AppSplash() {
  return (
    <div role="status" aria-label="Carregando o CS2 Arena" className="grid min-h-dvh place-items-center bg-bg bg-ambient">
      <div className="flex flex-col items-center gap-3">
        <LogoGlyph size={64} />
        <span className="font-heading text-xl font-bold tracking-[0.02em] text-fg">
          CS2 <span className="text-brand">Arena</span>
        </span>
      </div>
    </div>
  )
}
