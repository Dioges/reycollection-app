// Título de página do visual D: Manrope extra-negrito com o ponto âmbar, e uma linha de contexto embaixo.
import type { ReactNode } from 'react';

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
