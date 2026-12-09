// O símbolo da marca: três cartas empilhadas (gerações de jogos, uma era sobre a outra), em ouro. É o mesmo
// desenho de public/favicon.svg e dos ícones de public/icons.
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" className={className}>
      <rect width="64" height="64" rx="16" fill="var(--color-accent)" />
      <g fill="var(--color-rail)">
        <rect x="30" y="12" width="24" height="24" rx="6" opacity=".3" />
        <rect x="22" y="20" width="24" height="24" rx="6" opacity=".6" />
        <rect x="14" y="28" width="24" height="24" rx="6" />
      </g>
    </svg>
  );
}
