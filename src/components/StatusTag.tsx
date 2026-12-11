// Tag de status: fundo e texto neutros do tema, só o símbolo é colorido. Variantes: normal, vidro (sobre a capa)
// e só ícone (celular); o nome continua acessível por aria-label/title.
import type { CSSProperties } from 'react';
import type { Status } from '@/lib/types';
import { Icon, type IconName } from './Icon';

const LOOK: Record<Status, { icon: IconName; light: string; dark: string }> = {
  Jogando: { icon: 'play', light: '#c98a00', dark: '#f4c752' },
  Finalizado: { icon: 'finalizado', light: '#2e8b47', dark: '#5fbf7d' },
  Pausado: { icon: 'pause', light: '#6f7a8f', dark: '#9aa4b8' },
  'Quero jogar': { icon: 'marcador', light: '#7c5fd0', dark: '#b39bf0' },
};

export function StatusIcon({ status, className = 'size-3.5' }: { status: Status; className?: string }) {
  const look = LOOK[status];
  return (
    <span className="st-ico inline-flex" style={{ '--st-l': look.light, '--st-d': look.dark } as CSSProperties}>
      <Icon name={look.icon} className={className} />
    </span>
  );
}

export function StatusTag({
  status,
  variant = 'normal',
  iconOnly = false,
  className = '',
}: {
  status: Status;
  variant?: 'normal' | 'vidro';
  iconOnly?: boolean;
  className?: string;
}) {
  const skin =
    variant === 'vidro'
      ? 'border-black/10 bg-white/90 backdrop-blur-sm dark:border-white/10 dark:bg-[#20252d]/85'
      : 'border-line-strong bg-surface';
  return (
    <span
      title={status}
      aria-label={iconOnly ? status : undefined}
      className={`inline-flex shrink-0 items-center gap-1 rounded-[7px] border text-[11px] font-semibold whitespace-nowrap text-ink ${
        iconOnly ? 'size-6 justify-center' : 'h-[22px] pr-2 pl-1.5'
      } ${skin} ${className}`}
    >
      <StatusIcon status={status} />
      {!iconOnly && status}
    </span>
  );
}
