// Gráficos simples de uma série só, em HTML (sem biblioteca). Cada um é uma lista: o leitor de tela lê
// "2026, R$ 80,00 · 2 jogos" item por item, e quem enxerga vê as barras com o valor escrito em cada uma.
// Por ter uma série só, não há legenda; a cor de destaque (o ano atual) vem sempre com o rótulo do ano.
// Barras com ponta arredondada de 4 px, presas na linha de base; o title dá o detalhe ao passar o mouse.

import type { ReactNode } from 'react';
import { platformStyle } from './platformStyle';

export interface ChartItem {
  key: string;
  label: string; // embaixo da coluna ou ao lado da barra
  value: number; // tamanho da barra
  valueText: string; // o valor escrito
  note?: string; // complemento ao lado do valor (ex.: a parte em %), com mais peso
  detail?: string; // texto extra no title (dica ao passar o mouse)
  platform?: string; // barra nas cores desta plataforma (src/lib/platformColors.ts)
  highlight?: boolean;
  muted?: boolean; // linha de resumo ("Outras", "Anos anteriores"): fora da escala, em cinza
}

const scale = (items: ChartItem[]) => Math.max(1, ...items.filter((i) => !i.muted).map((i) => i.value));

// Colunas verticais (ex.: gastos por ano). color: classe de fundo da série.
export function ColumnChart({ items, color, label }: { items: ChartItem[]; color: string; label: string }) {
  const max = scale(items);
  return (
    <ul aria-label={label} className="flex gap-3 sm:gap-6">
      {items.map((item) => {
        // Até 78% da altura: o resto é do valor escrito em cima da coluna.
        const height = item.muted ? 78 : Math.max(2, (item.value / max) * 78);
        return (
          <li
            key={item.key}
            title={item.detail ? `${item.label}: ${item.detail}` : undefined}
            className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
          >
            <div className="flex h-36 w-full flex-col items-center justify-end gap-1 border-b border-line md:h-40">
              <span className="text-[11px] whitespace-nowrap text-muted sm:text-xs">{item.valueText}</span>
              <span
                aria-hidden="true"
                className={`w-full max-w-[72px] rounded-t-[4px] ${item.muted ? 'bg-muted/50' : item.highlight ? 'bg-accent-ink' : color}`}
                style={{ height: `${height}%` }}
              />
            </div>
            <span className="text-xs text-muted">{item.label}</span>
          </li>
        );
      })}
    </ul>
  );
}

// Barras horizontais (ex.: jogos e gastos por plataforma). before: algo antes do rótulo (o ponto da plataforma).
// onSelect: cada linha vira um botão (ex.: abrir a coleção filtrada); selectLabel é o nome dele para leitor de tela.
// columns: com muitas linhas, no computador elas se dividem em duas colunas (nenhuma fica escondida).
export function BarList({
  items,
  label,
  before,
  max: fixedMax,
  onSelect,
  selectLabel,
  columns = false,
}: {
  items: ChartItem[];
  label: string;
  before?: (item: ChartItem) => ReactNode;
  max?: number; // escala fixa; sem ela, a maior barra é a cheia
  onSelect?: (item: ChartItem) => void;
  selectLabel?: (item: ChartItem) => string;
  columns?: boolean;
}) {
  const max = fixedMax ?? scale(items);
  return (
    <ul aria-label={label} className={`flex flex-col gap-3 ${columns ? 'md:grid md:grid-cols-2 md:gap-x-8' : ''}`}>
      {items.map((item) => {
        const row = (
          <>
            <div className="flex items-center gap-2">
              {before?.(item)}
              <span className="min-w-0 truncate">{item.label}</span>
              <span className="ml-auto shrink-0 text-muted">
                {item.valueText}
                {item.note && <span className="ml-2 font-medium text-ink">{item.note}</span>}
              </span>
            </div>
            <div className="h-2 rounded-[4px] bg-line">
              <div
                className={`h-2 rounded-[4px] ${item.muted ? 'bg-muted/50' : item.platform ? 'plat-bar' : 'bg-ink'}`}
                style={{
                  ...(item.platform && !item.muted ? platformStyle(item.platform) : {}),
                  width: `${item.muted ? 100 : Math.max(2, (item.value / max) * 100)}%`,
                }}
              />
            </div>
          </>
        );
        return (
          <li key={item.key} title={item.detail} className="text-[13px]">
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(item)}
                aria-label={selectLabel?.(item)}
                className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] cursor-pointer flex-col justify-center gap-1.5 rounded-lg px-2 py-1 text-left hover:bg-page focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-accent-ink"
              >
                {row}
              </button>
            ) : (
              <div className="flex flex-col gap-1.5">{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
