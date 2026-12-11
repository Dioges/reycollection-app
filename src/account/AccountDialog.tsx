// Janela "Sua conta": vincular a coleção a uma conta (Google ou Apple), entrar numa conta que já existe, sair,
// e exportar ou importar a coleção (backup JSON ou CSV do GameEye). No celular, sobe de baixo como uma folha.
import type { Provider } from '@supabase/auth-js';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import type { AuthMode, CollectionStore } from '@/data/collectionStore';
import { openPanel } from '@/app/panels';
import { useCollection, useCollectionStore } from '@/data/useCollection';
import { Modal } from '@/forms/Modal';
import { ProviderIcon } from '@/components/ProviderIcon';
import { BUTTON, BUTTON_PRIMARY } from '@/forms/styles';
import {
  backupFileName,
  backupJson,
  type ImportFile,
  type ImportMode,
  importQuestion,
  planImport,
  readImportFile,
} from '@/lib/backup';
import { todayLocal } from '@/lib/format';
import type { Game } from '@/lib/types';

type Step = 'conta' | 'sair' | 'importar';

const PROVIDERS: [Provider, string][] = [
  ['google', 'Google'],
  ['apple', 'Apple'],
];

const OPTION =
  'flex min-h-12 w-full items-center gap-3 rounded-xl border border-field bg-surface px-4 py-2.5 text-left ' +
  'text-sm font-semibold text-ink hover:border-rail disabled:opacity-50';
const MARK = 'grid size-7 shrink-0 place-items-center rounded-full bg-page font-display text-sm font-extrabold';
const GROUP_TITLE = 'text-[11px] font-bold tracking-[0.12em] text-muted uppercase';

// Baixa o arquivo de backup. Liberar a URL logo após o clique pode cancelar o download em alguns navegadores.
function exportBackup(games: Game[]) {
  const url = URL.createObjectURL(new Blob([backupJson(games)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = backupFileName(todayLocal());
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Grava a importação e oferece Desfazer, que devolve a coleção de antes. Roda depois de a janela fechar.
async function runImport(store: CollectionStore, file: ImportFile, mode: ImportMode) {
  const before = store.getSnapshot().games;
  const plan = planImport(before, file, mode);
  if (!plan.games) {
    store.notify(plan.message);
    return;
  }
  const next = plan.games;
  const ok = await store.commit(() => next, { changed: plan.changed, replace: plan.replace });
  if (!ok) {
    if (store.getSnapshot().status !== 'offline') store.notify('Não foi possível salvar a importação no banco.');
    return;
  }
  store.notify(plan.message, {
    label: 'Desfazer',
    run: async () => {
      const undone = await store.commit(() => before, { replace: true });
      store.notify(undone ? 'Importação desfeita.' : 'Não foi possível desfazer a importação.');
    },
  });
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className={GROUP_TITLE}>{title}</h3>
      {children}
    </section>
  );
}

export function AccountDialog({ onClose }: { onClose: () => void }) {
  const store = useCollectionStore();
  const { account, auth, games, status } = useCollection();
  const [step, setStep] = useState<Step>('conta');
  const [pending, setPending] = useState<ImportFile | null>(null);
  const [fileMessage, setFileMessage] = useState('');
  const titleId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const firstButton = useRef<HTMLButtonElement>(null);
  const stepChanged = useRef(false);

  // Ao trocar de passo, o foco vai ao primeiro botão do passo novo (o anterior sumiu da tela).
  useEffect(() => {
    if (stepChanged.current) firstButton.current?.focus();
    stepChanged.current = true;
  }, [step]);

  const anonymous = account?.anonymous ?? true;
  const online = status === 'online';
  const busy = auth.busy || !online;

  const authenticate = (provider: Provider, mode: AuthMode) => {
    setFileMessage('');
    void store.authenticate(provider, mode);
  };

  const chooseFile = async (chosen: File) => {
    const result = readImportFile(await chosen.text());
    if ('error' in result) {
      setFileMessage(result.error);
      return;
    }
    if (!result.games.length) {
      const ignored = result.ignored.length ? ` ${result.ignored.join('; ')}.` : '';
      setFileMessage(`Nenhum jogo válido encontrado no arquivo.${ignored}`);
      return;
    }
    // Coleção vazia: não há o que perder, importa direto.
    if (!games.length) {
      onClose();
      void runImport(store, result, 'replace');
      return;
    }
    setFileMessage('');
    setPending(result);
    setStep('importar');
  };

  const importAs = (mode: ImportMode) => {
    if (!pending) return;
    onClose();
    void runImport(store, pending, mode);
  };

  const header = (eyebrow: string, title: string) => (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-[11px] font-bold tracking-[0.12em] text-accent-ink">{eyebrow}</p>
        <h2 id={titleId} className="mt-1 font-display text-xl leading-tight font-extrabold">
          {title}
          <span aria-hidden="true" className="text-accent">
            .
          </span>
        </h2>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar"
        className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-xl text-muted hover:bg-page"
      >
        ×
      </button>
    </div>
  );

  const message = fileMessage || auth.message;

  return (
    <Modal labelledBy={titleId} onClose={onClose} variant="folha">
      <div className="flex flex-col gap-5 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:p-6">
        {step === 'importar' && pending ? (
          <>
            {header('IMPORTAR COLEÇÃO', 'Como importar?')}
            <p className="text-sm text-muted">{importQuestion(pending, games.length)}</p>
            <div className="flex flex-col gap-2">
              <button ref={firstButton} type="button" onClick={() => importAs('merge')} className={OPTION}>
                <span>
                  Mesclar com a coleção
                  <small className="mt-0.5 block text-xs font-normal text-muted">
                    Adiciona os jogos novos e atualiza os que estão mais recentes no arquivo. Nada é apagado.
                  </small>
                </span>
              </button>
              <button type="button" onClick={() => importAs('replace')} className={OPTION}>
                <span>
                  Substituir a coleção
                  <small className="mt-0.5 block text-xs font-normal text-muted">
                    A coleção fica igual ao arquivo: jogos que não estão nele são apagados.
                  </small>
                </span>
              </button>
            </div>
            <button type="button" onClick={() => setStep('conta')} className={`${BUTTON} md:self-end`}>
              Cancelar
            </button>
          </>
        ) : step === 'sair' ? (
          <>
            {header('SUA CONTA', 'Sair da conta?')}
            <p className="text-sm text-muted">
              Sua coleção continua salva na conta. Neste dispositivo, o navegador começa uma coleção nova e vazia.
            </p>
            <p role="status" className="min-h-5 text-sm text-muted empty:hidden">
              {auth.message}
            </p>
            <div className="flex gap-2 md:justify-end">
              <button
                ref={firstButton}
                type="button"
                onClick={() => setStep('conta')}
                className={`${BUTTON} flex-1 md:flex-none`}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={auth.busy}
                onClick={() => void store.signOut()}
                className={`${BUTTON_PRIMARY} flex-1 md:flex-none`}
              >
                Sair da conta
              </button>
            </div>
          </>
        ) : (
          <>
            {header('SUA CONTA', anonymous ? 'Acesse sua coleção' : 'Sua conta')}
            <p className="text-sm text-muted">
              {anonymous
                ? 'Vincule sua coleção atual a uma conta para acessá-la em outros dispositivos. Se já tem uma conta, entre nela e seus jogos serão combinados.'
                : 'Sua coleção está salva nesta conta e pode ser acessada em outros dispositivos.'}
            </p>

            {anonymous ? (
              <>
                <Group title="Vincular esta coleção">
                  {PROVIDERS.map(([provider, name], index) => (
                    <button
                      key={provider}
                      ref={index === 0 ? firstButton : undefined}
                      type="button"
                      disabled={busy}
                      onClick={() => authenticate(provider, 'link')}
                      className={OPTION}
                    >
                      <ProviderIcon provider={provider} />
                      Continuar com {name}
                    </button>
                  ))}
                </Group>
                <Group title="Já tem uma conta?">
                  {PROVIDERS.map(([provider, name]) => (
                    <button
                      key={provider}
                      type="button"
                      disabled={busy}
                      onClick={() => authenticate(provider, 'signin')}
                      className={OPTION}
                    >
                      <ProviderIcon provider={provider} />
                      Entrar com {name}
                    </button>
                  ))}
                </Group>
              </>
            ) : (
              <Group title="Conectado">
                <div className="flex items-center gap-3 rounded-xl bg-page p-3">
                  <span
                    aria-hidden="true"
                    className="grid size-10 shrink-0 place-items-center rounded-full bg-[#d8c5a5] font-display font-extrabold text-[#423a31]"
                  >
                    {account?.initial}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{account?.name}</p>
                    {account?.email && <p className="truncate text-xs text-muted">{account.email}</p>}
                  </div>
                  <button
                    ref={firstButton}
                    type="button"
                    disabled={auth.busy}
                    onClick={() => setStep('sair')}
                    className={BUTTON}
                  >
                    Sair
                  </button>
                </div>
              </Group>
            )}

            <Group title="Sua coleção">
              <button
                type="button"
                disabled={!games.length}
                onClick={() => {
                  exportBackup(games);
                  store.notify('Backup exportado com sucesso.');
                  onClose();
                }}
                className={OPTION}
              >
                <span aria-hidden="true" className={MARK}>
                  ↓
                </span>
                Exportar coleção
                <small className="ml-auto text-xs font-normal text-muted">JSON</small>
              </button>
              {online && (
                <button type="button" onClick={() => fileInput.current?.click()} className={OPTION}>
                  <span aria-hidden="true" className={MARK}>
                    ↑
                  </span>
                  Importar coleção
                  <small className="ml-auto text-xs font-normal text-muted">JSON ou CSV do GameEye</small>
                </button>
              )}
              {online && (
                <button type="button" onClick={() => openPanel('capas')} className={OPTION}>
                  <span aria-hidden="true" className={MARK}>
                    ▣
                  </span>
                  Buscar capas que faltam
                  <small className="ml-auto text-xs font-normal text-muted">IGDB e TheGamesDB</small>
                </button>
              )}
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json,text/csv,.csv"
                hidden
                data-testid="arquivo-importar"
                onChange={(event) => {
                  const chosen = event.target.files?.[0];
                  event.target.value = ''; // permite escolher o mesmo arquivo de novo
                  if (chosen) void chooseFile(chosen);
                }}
              />
            </Group>

            <p role="status" className="text-sm text-muted empty:hidden">
              {message}
            </p>
          </>
        )}
      </div>
    </Modal>
  );
}
