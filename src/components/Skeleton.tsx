// Bloco cinza no lugar de um conteúdo que ainda está carregando (o "esqueleto" da tela).
// Ocupa o espaço que o conteúdo vai ocupar: quando a coleção chega, o resto da página não pula para baixo.
// Pulsa devagar, menos para quem pediu ao sistema menos movimento na tela (motion-safe).
export function Skeleton({ className = '' }: { className?: string }) {
  // Cantos arredondados de 12 px, a não ser que className já traga outro (duas classes rounded brigariam).
  const corners = className.includes('rounded') ? '' : 'rounded-xl';
  return (
    <div
      aria-hidden="true"
      data-testid="esqueleto"
      className={`bg-line motion-safe:animate-pulse ${corners} ${className}`}
    />
  );
}

// Várias cópias seguidas (uma lista de capas, linhas de um gráfico).
export function Skeletons({ count, className = '' }: { count: number; className?: string }) {
  return Array.from({ length: count }, (_, i) => <Skeleton key={i} className={className} />);
}
