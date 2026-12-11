// Status do jogo: texto neutro do tema, só o símbolo é colorido (a cor nunca é a única pista: o símbolo e o nome
// também dizem o status).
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

// Status como rodapé de cartão: símbolo colorido + nome em texto neutro, sem caixa. iconOnly (listas no celular):
// só o símbolo, com o nome no aria-label.
export function StatusTag({
  status,
  iconOnly = false,
  className = '',
}: {
  status: Status;
  iconOnly?: boolean;
  className?: string;
}) {
  if (iconOnly) {
    return (
      <span role="img" aria-label={status} title={status} className={`inline-flex ${className}`}>
        <StatusIcon status={status} className="size-4" />
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap text-ink ${className}`}>
      <StatusIcon status={status} className="size-4" />
      {status}
    </span>
  );
}
