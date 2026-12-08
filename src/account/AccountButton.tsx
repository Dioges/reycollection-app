// Avatar que abre a janela "Sua conta". Na conta anônima mostra "R" e convida a salvar a coleção.
import { useCollection } from '@/data/useCollection';
import { setAccountOpen } from './accountState';

export function AccountButton({ className = '' }: { className?: string }) {
  const { account } = useCollection();
  if (!account) return null;
  const label = account.anonymous ? 'Sua conta: salvar coleção' : `Sua conta: ${account.name}`;
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={label}
      title={label}
      onClick={() => setAccountOpen(true)}
      className={`grid size-11 shrink-0 place-items-center rounded-full ${className}`}
    >
      <span
        aria-hidden="true"
        className="grid size-9 place-items-center rounded-full bg-[#d8c5a5] font-display text-sm font-extrabold text-[#423a31]"
      >
        {account.initial}
      </span>
    </button>
  );
}
