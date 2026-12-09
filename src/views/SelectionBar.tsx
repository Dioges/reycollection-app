// Barra da seleção em lote: fica presa embaixo da tela (no celular, logo acima das abas) enquanto a pessoa marca
// os jogos. Mostra quantos estão marcados, "Selecionar todos", a plataforma nova e o botão que aplica a troca.
// O atributo data-selecao esconde o botão + do celular (ver AppShell), que ficaria embaixo da barra.
// Carregada só quando a pessoa entra no modo de seleção (lazy, em Colecao).
import { useRef, useState } from 'react';
import { useCollectionStore } from '@/data/useCollection';
import { bulkPlatformGroups } from '@/lib/bulk';
import { plural } from '@/lib/format';
import type { Game } from '@/lib/types';
import { useBulkPlatform } from './useBulkPlatform';

interface Props {
  selected: Game[]; // os jogos marcados
  allVisible: boolean; // todos os jogos à vista já estão marcados
  games: Game[]; // a coleção inteira: dá as plataformas do grupo "Da sua coleção"
  onToggleAll: () => void;
  onDone: () => void; // a troca foi gravada: sai do modo de seleção
  onCancel: () => void;
}

const BAR_BUTTON = 'h-11 shrink-0 rounded-[10px] px-3 text-sm font-semibold md:h-10';

export function SelectionBar({ selected, allVisible, games, onToggleAll, onDone, onCancel }: Props) {
  const store = useCollectionStore();
  const changePlatform = useBulkPlatform();
  const [platform, setPlatform] = useState('');
  const select = useRef<HTMLSelectElement>(null);
  const count = selected.length;

  const apply = async () => {
    if (!platform) {
      select.current?.focus();
      store.notify('Escolha a nova plataforma.');
      return;
    }
    if (await changePlatform(selected, platform)) onDone();
  };

  return (
    <div
      role="region"
      aria-label="Jogos selecionados"
      data-selecao
      className="fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-30 bg-rail px-4 py-3 text-white shadow-[0_-8px_24px_rgba(17,21,28,.25)] dark:ring-1 dark:ring-field md:right-10 md:bottom-5 md:left-[calc(76px+2.5rem)] md:rounded-2xl md:px-5"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p aria-live="polite" className="text-sm font-semibold" data-testid="contagem-selecao">
          {count ? plural(count, 'jogo selecionado', 'jogos selecionados') : 'Escolha os jogos'}
        </p>
        <button type="button" onClick={onToggleAll} className={`${BAR_BUTTON} text-accent hover:bg-white/5`}>
          {allVisible ? 'Limpar seleção' : 'Selecionar todos'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cancelar seleção"
          className={`${BAR_BUTTON} ml-auto w-11 border border-white/20 hover:bg-white/5 md:order-last md:ml-0 md:w-auto`}
        >
          {/* No celular, só o ×: com o texto, a primeira linha não cabia e a barra ia para três linhas. */}
          <span aria-hidden="true" className="text-xl md:hidden">
            ×
          </span>
          <span aria-hidden="true" className="hidden md:inline">
            Cancelar
          </span>
        </button>
        <div className="flex w-full gap-2 md:ml-auto md:w-auto">
          <select
            ref={select}
            aria-label="Nova plataforma dos jogos selecionados"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className="h-11 min-w-0 flex-1 rounded-[10px] border border-white/20 bg-rail-active px-3 text-base text-white md:h-10 md:w-56 md:flex-none md:text-sm"
          >
            <option value="">Nova plataforma…</option>
            {bulkPlatformGroups(games).map(([label, names]) => (
              <optgroup key={label} label={label}>
                {names.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </optgroup>
            ))}
          </select>
          <button
            type="button"
            disabled={!count}
            onClick={() => void apply()}
            className={`${BAR_BUTTON} bg-accent px-4 text-rail hover:brightness-105 disabled:opacity-50`}
          >
            Trocar plataforma
          </button>
        </div>
      </div>
    </div>
  );
}
