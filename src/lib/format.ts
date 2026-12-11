// Formatação de textos, datas e valores. Funções puras.

// Data de hoje no fuso local (toISOString usa UTC e adianta o dia após as 21h no Brasil).
export function todayLocal(date: Date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function money(value: number | string | null | undefined): string {
  return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 });
}

// "2026-03-01" → "01/03/2026".
export const brDate = (iso: string) => iso.split('-').reverse().join('/');

// Remove acentos e troca espaços por hífen (usado em nomes de classe CSS, ex.: status-Quero-jogar).
export function slug(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '-');
}

// Até três palavras do título, sem pontuação, para a capa gerada.
export function shortTitle(title: string): string {
  const words = title.replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/);
  return (words.length > 2 ? words.slice(0, 3) : words).join(' ');
}

// Até duas iniciais do título, para a capa gerada ("The Legend of Zelda" → "LZ"). Artigos e preposições não contam.
const MINOR_WORDS = new Set(['the', 'a', 'an', 'of', 'and', 'o', 'os', 'as', 'de', 'do', 'da', 'dos', 'das', 'e']);
export function initials(title: string): string {
  const words = title
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .split(/\s+/)
    .filter(Boolean);
  const main = words.filter((word) => !MINOR_WORDS.has(word.toLowerCase()));
  return (main.length ? main : words)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
}

// Junta nomes com ", " sem passar de max caracteres e sem cortar um nome pela metade.
export function joinWithinLimit(names: readonly string[], max: number): string {
  let text = '';
  for (const name of names) {
    const next = text ? `${text}, ${name}` : name;
    if (next.length > max) break;
    text = next;
  }
  return text;
}

// "1 jogo", "3 jogos": o número com a palavra no singular ou no plural.
export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
