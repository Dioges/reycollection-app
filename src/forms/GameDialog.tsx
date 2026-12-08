// Formulário de jogo: cadastro (começa pela pesquisa na IGDB) e edição. Grava ao enviar; se a gravação falhar,
// a janela continua aberta com o que foi digitado, para tentar de novo.
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { useCollection, useCollectionStore } from '@/data/useCollection';
import { todayLocal } from '@/lib/format';
import { coverSrc, hasCover, sourceLabel } from '@/lib/model';
import { type Game, STATUSES } from '@/lib/types';
import {
  buildGame,
  canToggleWishlist,
  type CoverState,
  duplicateKey,
  duplicateMessage,
  duplicateOf,
  type FormValues,
  fromSearchResult,
  initialCover,
  initialValues,
  platformGroups,
  withStatus,
} from './gameForm';
import { IgdbSearch } from './IgdbSearch';
import { Modal } from './Modal';
import { BUTTON, BUTTON_PRIMARY, INPUT, LABEL } from './styles';

export function GameDialog({
  mode,
  game,
  wishlist = false,
  onClose,
  onDelete,
}: {
  mode: 'add' | 'edit';
  game: Game | null;
  wishlist?: boolean;
  onClose: () => void;
  onDelete: (game: Game) => void;
}) {
  const store = useCollectionStore();
  const { games } = useCollection();
  const today = todayLocal();
  const titleId = useId();
  const [step, setStep] = useState<'busca' | 'campos'>(mode === 'add' ? 'busca' : 'campos');
  const [values, setValues] = useState<FormValues>(() => initialValues(game, mode, today, wishlist));
  const [cover, setCover] = useState<CoverState>(() => initialCover(game));
  const [gamePlatforms, setGamePlatforms] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState<{ key: string; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const platformRef = useRef<HTMLSelectElement>(null);
  // Campo que recebe o foco quando os campos aparecem depois da pesquisa (eles ainda não existem na tela antes).
  const focusAfterSearch = useRef<'titulo' | 'plataforma' | null>(null);

  // Ao trocar da pesquisa para os campos, o foco vai ao título (ou à plataforma, se o jogo tem várias).
  useEffect(() => {
    if (focusAfterSearch.current === 'plataforma') platformRef.current?.focus();
    else if (focusAfterSearch.current === 'titulo') titleRef.current?.focus();
    focusAfterSearch.current = null;
  }, [step]);

  const set = (change: Partial<FormValues>) => setValues((current) => ({ ...current, ...change }));
  const built = buildGame(values, cover, game, 0, () => 0); // só para comparar; o de verdade é montado ao salvar
  const key = duplicateKey(built);
  const warning = confirmed?.key === key ? confirmed.text : '';
  const src = coverSrc(cover, 't_cover_small_2x');
  const coverFrom = hasCover({ coverImage: cover.coverImage }) ? 'IGDB' : sourceLabel(cover.coverSource);
  const heading = mode === 'edit' ? (game?.wishlist ? 'Editar desejo' : 'Editar jogo') : 'Adicionar jogo';
  const submitLabel = warning
    ? mode === 'add'
      ? 'Adicionar mesmo assim'
      : 'Salvar mesmo assim'
    : mode === 'add'
      ? values.wishlist
        ? 'Adicionar à lista'
        : 'Adicionar à coleção'
      : 'Salvar alterações';

  function applyResult(result: Parameters<typeof fromSearchResult>[0], platform: string) {
    const filled = fromSearchResult(result, platform, today, values.wishlist);
    setValues(filled.values);
    setCover(filled.cover);
    setGamePlatforms(filled.platforms);
    focusAfterSearch.current = !filled.values.platform && filled.platforms.length > 1 ? 'plataforma' : 'titulo';
    setStep('campos');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = buildGame(values, cover, game, Date.now());
    const duplicate = duplicateOf(games, next, game);
    // Primeiro envio com um repetido: só avisa. Enviar de novo sem mudar título, plataforma e mídia confirma.
    if (duplicate && confirmed?.key !== duplicateKey(next)) {
      setConfirmed({ key: duplicateKey(next), text: duplicateMessage(duplicate, mode) });
      return;
    }
    setSaving(true);
    const ok = await store.commit((list) => (game ? list.map((g) => (g.id === game.id ? next : g)) : [next, ...list]), {
      changed: [next.id],
    });
    setSaving(false);
    if (!ok) return;
    onClose();
    if (game?.wishlist && !next.wishlist) store.notify(`“${next.title}” agora está na sua coleção.`);
    else if (game) store.notify('Jogo atualizado.');
    else store.notify(next.wishlist ? 'Jogo adicionado à lista de desejos.' : 'Jogo adicionado à coleção.');
  }

  return (
    <Modal labelledBy={titleId} onClose={onClose} initialFocus={mode === 'add' ? searchRef : titleRef}>
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-surface px-5 py-4 md:px-6">
        <h2 id={titleId} className="font-display text-xl font-extrabold">
          {heading}
          <span aria-hidden="true" className="text-accent">
            .
          </span>
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="ml-auto grid size-11 place-items-center rounded-full text-2xl leading-none text-muted hover:bg-page md:size-9"
        >
          ×
        </button>
      </div>

      {step === 'busca' ? (
        <div className="p-5 md:p-6">
          <IgdbSearch
            autoFocusRef={searchRef}
            onUse={applyResult}
            onManual={() => {
              focusAfterSearch.current = 'titulo';
              setStep('campos');
            }}
          />
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col">
          <div className="flex flex-col gap-4 p-5 md:p-6">
            <div className="flex items-center gap-4">
              {src ? (
                <img src={src} alt="Capa escolhida" className="h-24 w-[72px] shrink-0 rounded-lg object-cover" />
              ) : (
                <span className="grid h-24 w-[72px] shrink-0 place-items-center rounded-lg bg-line text-center text-[11px] text-muted">
                  Sem capa
                </span>
              )}
              <div className="flex flex-col items-start gap-2">
                <p data-testid="capa-status" className="text-[13px] text-muted">
                  {src ? `Capa: ${coverFrom}.` : 'Sem capa, o jogo usa uma capa gerada com as cores dele.'}
                </p>
                {src && (
                  <button
                    type="button"
                    onClick={() => setCover({ ...cover, coverImage: null, coverUrl: null, coverSource: null })}
                    className={BUTTON}
                  >
                    Remover capa
                  </button>
                )}
              </div>
            </div>

            <label className={LABEL}>
              Título
              <input
                ref={titleRef}
                required
                maxLength={200}
                value={values.title}
                onChange={(e) => set({ title: e.target.value })}
                className={INPUT}
              />
            </label>

            <div className="grid gap-4 md:grid-cols-2">
              <label className={LABEL}>
                Plataforma
                <select
                  ref={platformRef}
                  required
                  value={values.platform}
                  onChange={(e) => set({ platform: e.target.value })}
                  className={INPUT}
                >
                  <option value="">
                    {gamePlatforms.length > 1 && !values.platform ? 'Escolha a plataforma deste jogo…' : 'Selecione…'}
                  </option>
                  {platformGroups(values.platform, gamePlatforms).map(([label, names]) => (
                    <optgroup key={label} label={label}>
                      {names.map((name) => (
                        <option key={name}>{name}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <label className={LABEL}>
                Gênero
                <input
                  maxLength={200}
                  value={values.genre}
                  onChange={(e) => set({ genre: e.target.value })}
                  placeholder="Aventura, RPG"
                  className={INPUT}
                />
              </label>
            </div>

            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1.5 text-[13px] font-medium text-muted">Status</legend>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                {STATUSES.map((status) => (
                  <label
                    key={status}
                    className="flex h-11 cursor-pointer items-center justify-center rounded-[10px] border border-line-strong text-sm has-checked:border-rail has-checked:bg-rail has-checked:font-semibold has-checked:text-white has-focus-visible:ring-3 has-focus-visible:ring-accent/40 md:h-10"
                  >
                    <input
                      type="radio"
                      name="status"
                      value={status}
                      checked={values.status === status}
                      onChange={() => setValues((v) => withStatus(v, status, today))}
                      className="sr-only"
                    />
                    {status}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
              {values.status === 'Finalizado' && (
                <label className={LABEL}>
                  Finalizado em
                  <input
                    type="date"
                    value={values.finishedAt}
                    max={today}
                    onChange={(e) => set({ finishedAt: e.target.value })}
                    className={INPUT}
                  />
                </label>
              )}
              <label className={LABEL}>
                Nota (0 a 10)
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={10}
                  step={0.1}
                  value={values.rating}
                  onChange={(e) => set({ rating: e.target.value })}
                  className={INPUT}
                />
              </label>
              <label className={LABEL}>
                Preço pago (R$)
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step={0.01}
                  value={values.price}
                  onChange={(e) => set({ price: e.target.value })}
                  className={INPUT}
                />
              </label>
              <label className={LABEL}>
                Data da compra
                <input
                  type="date"
                  value={values.date}
                  onChange={(e) => set({ date: e.target.value })}
                  className={INPUT}
                />
              </label>
            </div>

            <label className={LABEL}>
              Notas
              <textarea
                rows={3}
                maxLength={500}
                value={values.notes}
                onChange={(e) => set({ notes: e.target.value })}
                className={`${INPUT} h-auto py-2.5`}
              />
            </label>

            <div className="flex flex-col gap-1">
              {canToggleWishlist(mode, game) && (
                <label className="flex min-h-11 items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={values.wishlist}
                    onChange={(e) => set({ wishlist: e.target.checked })}
                    className="size-5 accent-[#11151c]"
                  />
                  Na lista de desejos (ainda não tenho)
                </label>
              )}
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={values.digital}
                  onChange={(e) => set({ digital: e.target.checked })}
                  className="size-5 accent-[#11151c]"
                />
                Cópia digital (sem mídia física)
              </label>
            </div>

            {warning && (
              <p role="alert" className="rounded-[10px] border border-accent bg-accent/15 px-3 py-2.5 text-sm">
                {warning}
              </p>
            )}
          </div>

          <div className="sticky bottom-0 flex items-center gap-2 border-t border-line bg-surface px-5 py-3 md:px-6">
            {mode === 'edit' && game && (
              <button
                type="button"
                onClick={() => onDelete(game)}
                className="h-11 rounded-[10px] px-3 text-sm font-medium text-[#c0392b] hover:bg-[#c0392b]/10 md:h-10"
              >
                {game.wishlist ? 'Excluir da lista' : 'Excluir jogo'}
              </button>
            )}
            <button type="button" onClick={onClose} className={`${BUTTON} ml-auto max-md:hidden`}>
              Cancelar
            </button>
            <button type="submit" disabled={saving} className={`${BUTTON_PRIMARY} max-md:ml-auto max-md:flex-1`}>
              {submitLabel}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
