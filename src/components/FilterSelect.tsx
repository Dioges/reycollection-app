// Seletor dos filtros da Coleção (Plataforma, Gênero, Mídia e Ordenar): um <select> nativo com o visual do app.
// Fechado: seta própria, e o filtro em uso fica destacado (borda e texto fortes). Aberto: no computador, a lista
// ganha o visual do app onde o navegador permite (.rc-select em index.css); no celular, fica a lista do sistema.
import type { SelectHTMLAttributes } from 'react';
import { Icon } from './Icon';

interface Props extends SelectHTMLAttributes<HTMLSelectElement> {
  active?: boolean; // o filtro está restringindo a lista (valor diferente de "todos")
  wrapperClassName?: string; // largura e visibilidade do conjunto (ex.: "hidden md:block")
}

export function FilterSelect({ active = false, wrapperClassName = '', className = '', children, ...props }: Props) {
  return (
    <div className={`relative min-w-0 ${wrapperClassName}`}>
      <select
        {...props}
        data-active={active || undefined}
        className={
          'rc-select h-11 w-full min-w-0 cursor-pointer appearance-none truncate rounded-[10px] border border-field ' +
          'bg-surface pr-9 pl-3 text-base text-ink transition-colors hover:border-ink ' +
          'focus-visible:border-accent-ink focus-visible:ring-3 focus-visible:ring-accent/25 focus-visible:outline-none ' +
          'data-active:border-action data-active:font-semibold md:h-[38px] md:text-[13px] ' +
          className
        }
      >
        {children}
      </select>
      <Icon name="abaixo" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" />
    </div>
  );
}
