// Título de página do visual D: Manrope extra-negrito com o ponto âmbar, e uma linha de contexto embaixo.
import type { ReactNode } from 'react';
import { useCanEdit } from '@/data/useCollection';
import { Icon } from './Icon';

export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-[26px] leading-tight font-extrabold tracking-tight md:text-3xl">
          {title}
          <span aria-hidden="true" className="text-accent">
            .
          </span>
        </h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {children}
    </header>
  );
}

// "Adicionar jogo" do topo das telas, só no computador (no celular, o botão + flutuante faz isso).
// Some sem conexão: a coleção fica só para consulta.
export function AddButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  if (!useCanEdit()) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="hidden h-[42px] items-center gap-2 rounded-[11px] bg-action px-4 text-sm font-semibold text-on-action hover:bg-action-hover md:flex"
    >
      <Icon name="mais" className="size-[18px] text-accent dark:text-on-action" />
      {children}
    </button>
  );
}
