// "Comprei!": registra a data e o preço da compra de um desejo e o leva para a coleção.
// No celular, sobe de baixo como uma folha, perto do polegar.
import { type FormEvent, useId, useRef, useState } from 'react';
import { GameCover } from '@/components/GameCover';
import { useCanEdit, useCollectionStore } from '@/data/useCollection';
import { todayLocal } from '@/lib/format';
import type { Game } from '@/lib/types';
import { buildGame, initialCover, initialValues } from './gameForm';
import { Modal } from './Modal';
import { PriceInput } from './MaskedInputs';
import { BUTTON, BUTTON_PRIMARY, INPUT, LABEL } from './styles';

export function PurchaseDialog({ game, onClose }: { game: Game; onClose: () => void }) {
  const store = useCollectionStore();
  const canEdit = useCanEdit();
  const titleId = useId();
  const today = todayLocal();
  const [values, setValues] = useState(() => initialValues(game, 'buy', today));
  const [saving, setSaving] = useState(false);
  const priceRef = useRef<HTMLInputElement>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = buildGame(values, initialCover(game), game, Date.now());
    setSaving(true);
    const ok = await store.commit((list) => list.map((g) => (g.id === game.id ? next : g)), { changed: [game.id] });
    setSaving(false);
    if (!ok) return;
    onClose();
    store.notify(`“${game.title}” agora está na sua coleção.`);
  }

  return (
    <Modal labelledBy={titleId} onClose={onClose} initialFocus={priceRef} variant="folha">
      <form onSubmit={submit} className="flex flex-col gap-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:p-6">
        <div className="flex gap-4">
          <GameCover game={game} className="w-16 shrink-0 rounded-lg" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-[0.12em] text-accent-ink">REGISTRAR COMPRA</p>
            <h2 id={titleId} className="mt-1 font-display text-lg leading-tight font-extrabold">
              {game.title}
            </h2>
            <p className="text-[13px] text-muted">{game.platform}</p>
          </div>
        </div>
        {!canEdit && (
          <p role="alert" className="rounded-[10px] border border-accent bg-accent/15 px-3 py-2.5 text-sm">
            Sem conexão: o registro da compra só pode ser salvo quando a internet voltar.
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>
            Data da compra
            <input
              type="date"
              required
              value={values.date}
              max={today}
              onChange={(e) => setValues({ ...values, date: e.target.value })}
              className={INPUT}
            />
          </label>
          <label className={LABEL}>
            Preço pago
            <PriceInput
              inputRef={priceRef}
              value={values.price}
              onChange={(price) => setValues({ ...values, price })}
            />
          </label>
        </div>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={values.digital}
            onChange={(e) => setValues({ ...values, digital: e.target.checked })}
            className="size-5 accent-[#11151c]"
          />
          Comprei a versão digital
        </label>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className={`${BUTTON} flex-1 md:ml-auto md:flex-none`}>
            Cancelar
          </button>
          <button type="submit" disabled={saving || !canEdit} className={`${BUTTON_PRIMARY} flex-1 md:flex-none`}>
            Mover para a coleção
          </button>
        </div>
      </form>
    </Modal>
  );
}
