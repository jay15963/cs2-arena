/** Classes base dos controles de texto (DESIGN §5.23). Encolhem só com mouse no md+ (evita zoom do iOS/iPad). */
export const controlBase =
  'block w-full rounded-xl border border-control bg-surface-4 px-3.5 text-base text-fg placeholder:text-fg-subtle ' +
  'transition-[border-color,box-shadow] duration-150 hover:border-fg-subtle focus:border-brand focus:outline-none ' +
  'focus-visible:ring-2 focus-visible:ring-brand/40 aria-invalid:border-loss user-invalid:border-loss ' +
  'disabled:cursor-not-allowed disabled:opacity-50 read-only:bg-surface-3 pointer-fine:md:text-sm forced-colors:border-[ButtonText]'

export const controlHeight = 'h-12 pointer-fine:md:h-11'
