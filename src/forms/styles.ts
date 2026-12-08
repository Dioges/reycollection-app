// Classes dos campos e botões dos formulários, num lugar só. No celular, campos com 16 px de texto (o iPhone
// dá zoom em campos menores) e 44 px de altura, o mínimo para o toque.
export const INPUT =
  'h-11 w-full rounded-[10px] border border-line-strong bg-surface px-3 text-base text-ink outline-none ' +
  'focus:border-accent-ink focus:ring-3 focus:ring-accent/25 md:h-10 md:text-sm';
export const BUTTON =
  'h-11 rounded-[10px] border border-line-strong bg-surface px-4 text-sm font-medium text-ink hover:bg-page ' +
  'disabled:opacity-50 md:h-10';
export const BUTTON_PRIMARY =
  'h-11 rounded-[10px] bg-rail px-4 text-sm font-semibold text-white hover:bg-rail-active disabled:opacity-50 md:h-10';
export const LABEL = 'flex flex-col gap-1.5 text-[13px] font-medium text-muted';
