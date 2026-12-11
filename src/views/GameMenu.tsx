// Menu "⋯" do cartão: atalhos para editar, finalizar e excluir sem abrir o formulário. Só existe com conexão (sem
// ela a coleção é só para consulta). Clicar no cartão continua abrindo a edição; o menu é um extra.
import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { useGameActions } from '@/forms/gameActions';
import type { Game } from '@/lib/types';
import { useFinishGame } from './useFinishGame';

const ITEM =
  'flex h-9 w-full cursor-pointer items-center rounded-lg px-2.5 text-left text-[13px] hover:bg-line focus-visible:bg-line focus-visible:outline-none';

export function GameMenu({ game }: { game: Game }) {
  const actions = useGameActions();
  const finish = useFinishGame();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const items = () => [...(root.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
    items()[0]?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const list = items();
        const at = list.indexOf(document.activeElement as HTMLElement);
        const step = e.key === 'ArrowDown' ? 1 : -1;
        list[(at + step + list.length) % list.length]?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!actions.canEdit) return null;
  const run = (action: () => void) => () => {
    setOpen(false);
    action();
  };
  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-label={`Ações: ${game.title}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
        className="grid size-8 cursor-pointer place-items-center rounded-lg bg-surface/90 text-ink shadow-sm ring-1 ring-black/10 hover:bg-surface focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent-ink dark:ring-white/15"
      >
        <Icon name="mais-opcoes" className="size-4" />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute top-full right-0 z-[3] mt-1 w-52 rounded-xl border border-line-strong bg-surface p-1 text-ink shadow-lg"
        >
          <button type="button" role="menuitem" className={ITEM} onClick={run(() => actions.edit(game))}>
            Editar
          </button>
          {game.status !== 'Finalizado' && (
            <button type="button" role="menuitem" className={ITEM} onClick={run(() => void finish(game))}>
              Marcar como finalizado
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            className={`${ITEM} text-[#c02a36] dark:text-[#ff8a93]`}
            onClick={run(() => actions.remove(game))}
          >
            Excluir
          </button>
        </div>
      )}
    </div>
  );
}
