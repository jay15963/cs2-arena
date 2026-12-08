/**
 * Gradientes SVG globais (uma vez no shell): `url(#g-gold)` no troféu do Hall da Fama e `url(#g-brand)` em
 * ícones de destaque. Fica fora da tela e fora da árvore de acessibilidade.
 */
export function GradientDefs() {
  return (
    <svg aria-hidden focusable="false" width="0" height="0" className="pointer-events-none absolute size-0 overflow-hidden">
      <defs>
        <linearGradient id="g-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFDF9D" />
          <stop offset="1" stopColor="#B77B45" />
        </linearGradient>
        <linearGradient id="g-brand" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFC247" />
          <stop offset="0.55" stopColor="#FF9A1F" />
          <stop offset="1" stopColor="#FF6B1A" />
        </linearGradient>
      </defs>
    </svg>
  )
}
