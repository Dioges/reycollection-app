// Saudação da tela inicial: a hora do dia (do aparelho) e o primeiro nome. Função pura.

// Bom dia das 5h às 11h59, boa tarde das 12h às 17h59, boa noite das 18h às 4h59. Sem hora válida, "Olá".
export function greeting(now: Date, firstName: string): string {
  const hour = now.getHours();
  const word = Number.isNaN(hour)
    ? 'Olá'
    : hour >= 5 && hour < 12
      ? 'Bom dia'
      : hour >= 12 && hour < 18
        ? 'Boa tarde'
        : 'Boa noite';
  return `${word}, ${firstName || 'colecionador'}`;
}
