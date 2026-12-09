// Aviso para quem ainda abre o app pelo endereço antigo (rey-collection.vercel.app). Endereço novo é outro site para
// o navegador: a sessão e a cópia offline não vão junto. A coleção fica na conta (banco), então é só entrar de novo.
import { useState } from 'react';
import { BRAND, isLegacyHost, newAddress } from '@/lib/brand';

export function MovedBanner() {
  const [closed, setClosed] = useState(false);
  if (closed || typeof location === 'undefined' || !isLegacyHost(location.hostname)) return null;
  return (
    <div
      role="region"
      aria-label="Mudança de endereço"
      data-testid="aviso-mudanca"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-rail px-4 py-3 text-sm text-white md:pl-[92px]"
    >
      <p className="min-w-0 flex-1">
        <strong>{BRAND.legacyName}</strong> agora é <strong>{BRAND.name}</strong> e mudou de endereço. Abra o novo e
        entre de novo: sua coleção continua na sua conta. Sem conta? Exporte um backup antes.
      </p>
      <a
        href={newAddress(location.hash)}
        className="inline-flex h-10 items-center rounded-md bg-accent px-4 font-semibold text-rail"
      >
        Abrir {BRAND.host}
      </a>
      <button type="button" onClick={() => setClosed(true)} className="h-10 rounded-md px-3 hover:bg-white/10">
        Fechar
      </button>
    </div>
  );
}
