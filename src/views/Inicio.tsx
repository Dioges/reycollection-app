// Tela inicial: resumo da coleção, jogos adicionados por último, plataformas e os desejos no radar.
import { type ReactNode, useState } from 'react';
import { AccountButton } from '@/account/AccountButton';
import { ThemeToggle } from '@/app/ThemeToggle';
import { BarList } from '@/components/Charts';
import { GameCover } from '@/components/GameCover';
import { AddButton, PageHeader } from '@/components/PageHeader';
import { Skeleton, Skeletons } from '@/components/Skeleton';
import { loadingShape } from '@/data/loadingShape';
import { useCollection } from '@/data/useCollection';
import { useGameActions } from '@/forms/gameActions';
import { overview, wishes } from '@/lib/collection';
import { greeting } from '@/lib/greeting';
import { money, plural } from '@/lib/format';
import { BuyButton } from './BuyButton';
import { JogandoAgora, PlayingSkeleton } from './JogandoAgora';
import { useFitCount } from './useFitCount';

// "No radar": no mínimo 3 desejos; no computador, quantos couberem na altura do cartão (a da linha da grade).
const RADAR_MIN = 3;
const RADAR_MAX = 12;
const RADAR_ITEM = 48; // a capa de 36 px de largura tem 48 de altura
const RADAR_GAP = 12;
const MANY_PLATFORMS = 8; // acima disto, no computador, as barras se dividem em duas colunas
const LINK = 'shrink-0 py-2.5 text-[13px] text-muted hover:text-ink md:py-0';

function Stat({
  id,
  label,
  value,
  children,
  dark = false,
  className = '',
}: {
  id: string;
  className?: string;
  label: string;
  value: ReactNode;
  children?: ReactNode;
  dark?: boolean;
}) {
  return (
    <div
      data-testid={`resumo-${id}`}
      className={`${className} rounded-2xl p-3.5 md:p-[18px] ${dark ? 'bg-rail text-white dark:ring-1 dark:ring-line-strong' : 'border border-line bg-surface'}`}
    >
      <p className={`text-xs md:text-[13px] ${dark ? 'text-rail-muted' : 'text-muted'}`}>{label}</p>
      <p
        className={`mt-1 font-display text-[28px] leading-tight font-extrabold md:text-4xl ${dark ? 'text-accent' : ''}`}
      >
        {value}
      </p>
      {children}
    </div>
  );
}

function Section({
  id,
  title,
  link,
  className = '',
  children,
}: {
  id: string;
  title: string;
  link?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={className}>
      <div className="mb-3 flex items-baseline gap-3">
        <h2 id={id} className="font-display text-[17px] font-extrabold md:text-[19px]">
          {title}
        </h2>
        {link && <span className="ml-auto">{link}</span>}
      </div>
      {children}
    </section>
  );
}

// hidden: enquanto a coleção carrega, a mensagem ocupa o lugar dela sem aparecer (a página não pula quando chega).
const Empty = ({ hidden = false, children }: { hidden?: boolean; children: ReactNode }) => (
  <p className={`text-sm text-muted ${hidden ? 'invisible' : ''}`}>{children}</p>
);

export function Inicio({ onPickPlatform }: { onPickPlatform: (platform: string) => void }) {
  const { games, account, status } = useCollection();
  const actions = useGameActions();
  const [now] = useState(() => new Date()); // a hora da saudação é lida ao abrir a tela, não a cada render
  const o = overview(games);
  const wished = wishes(games)
    .sort((a, b) => b.addedAt - a.addedAt)
    .slice(0, RADAR_MAX);
  const { box: radarBox, count: radarCount } = useFitCount(RADAR_MIN, RADAR_MAX, RADAR_ITEM, RADAR_GAP);
  const radar = wished.slice(0, radarCount);
  const firstName = account && !account.anonymous ? account.name.split(/\s+/)[0] : '';
  const percent = Math.round(o.finishedShare * 100);
  const platforms = o.platforms; // todas: a lista não corta ninguém
  const loading = status === 'connecting';
  const expected = loadingShape(); // o que havia na última visita: decide onde vão os blocos de carregamento

  return (
    <>
      <PageHeader title={greeting(now, firstName)} subtitle="Sua coleção hoje.">
        <div className="-mt-1 flex items-center gap-1 self-start md:hidden">
          <ThemeToggle className="grid size-11 place-items-center rounded-xl text-muted hover:bg-line" />
          <AccountButton className="hover:bg-line" />
        </div>
        <AddButton onClick={() => actions.add()}>Adicionar jogo</AddButton>
      </PageHeader>

      {/* Enquanto carrega, um bloco no lugar do herói, para o resto não descer quando ele chegar. */}
      {loading ? expected.playing > 0 && <PlayingSkeleton count={expected.playing} /> : <JogandoAgora summary={o} />}

      <div className="mb-7 grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4">
        <Stat id="total" label="Total de jogos" value={o.total} dark>
          <p className="text-[11px] text-rail-muted md:text-xs">na coleção</p>
          <p className="text-[11px] text-rail-muted md:text-xs">{plural(o.wishes, 'desejado', 'desejados')}</p>
        </Stat>
        <Stat
          id="finalizados"
          label="Finalizados"
          value={
            <>
              {o.finished} <span className="font-sans text-xs font-medium text-muted md:text-sm">{percent}%</span>
            </>
          }
        >
          <div
            role="progressbar"
            aria-label="Parte da coleção já finalizada"
            aria-valuenow={percent}
            className="mt-2 h-1.5 rounded-[3px] bg-line"
          >
            <div className="h-1.5 rounded-[3px] bg-progress" style={{ width: `${o.finishedShare * 100}%` }} />
          </div>
        </Stat>
        <Stat
          className="col-span-2 md:col-span-1"
          id="valor"
          label="Valor investido"
          value={<span className="text-[22px] md:text-[32px]">{money(o.value)}</span>}
        >
          <p className="text-[11px] text-muted md:text-xs">em jogos físicos e digitais</p>
        </Stat>
      </div>

      <Section
        id="recentes"
        title="Adicionados recentemente"
        className="mb-7"
        link={
          <a href="#colecao" className={LINK}>
            Ver coleção
          </a>
        }
      >
        {loading && expected.owned ? (
          <div className="-mx-4 flex gap-3 overflow-hidden px-4 pb-1 md:mx-0 md:grid md:grid-cols-6 md:gap-[18px] md:px-0">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="w-[104px] shrink-0 md:w-auto">
                <Skeleton className="aspect-[3/4]" />
                <Skeleton className="mt-2 h-4 w-3/4 rounded-md md:h-5" />
              </div>
            ))}
          </div>
        ) : o.recent.length ? (
          <ul className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-6 md:gap-[18px] md:overflow-visible md:px-0">
            {o.recent.slice(0, 6).map((g) => (
              <li key={g.id} data-testid="recente" className="relative w-[104px] shrink-0 md:w-auto">
                <button
                  type="button"
                  onClick={() => actions.edit(g)}
                  aria-label={actions.label(g)}
                  className="absolute inset-0 z-[1] rounded-xl focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent-ink"
                />
                <GameCover game={g} className="rounded-xl" />
                <p className="mt-2 truncate text-xs font-bold md:text-[13px]" title={g.title}>
                  {g.title}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <Empty hidden={loading}>Sua coleção começa aqui: os jogos que você cadastrar aparecem nesta lista.</Empty>
        )}
      </Section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Section
          id="plataformas"
          title="Por plataforma"
          className="rounded-2xl border border-line bg-surface p-4 md:p-[18px]"
        >
          {loading && expected.owned ? (
            <div className="flex flex-col gap-3">
              <Skeletons count={4} className="h-8 rounded-md" />
            </div>
          ) : platforms.length ? (
            <>
              <p data-testid="resumo-plataformas" className="mb-3 text-xs text-muted">
                {plural(o.total, 'jogo', 'jogos')} · {plural(platforms.length, 'plataforma', 'plataformas')}
              </p>
              <BarList
                label="Jogos por plataforma"
                columns={platforms.length > MANY_PLATFORMS}
                max={platforms[0].count}
                onSelect={(item) => onPickPlatform(item.key)}
                selectLabel={(item) => `Ver ${item.label} na coleção, ${item.valueText}`}
                items={platforms.map((p) => ({
                  key: p.platform,
                  label: p.platform,
                  platform: p.platform,
                  detail: `${p.platform}: ${plural(p.count, 'jogo', 'jogos')}`,
                  value: p.count,
                  valueText: plural(p.count, 'jogo', 'jogos'),
                  note: `${Math.round(p.share * 100)}%`,
                }))}
              />
            </>
          ) : (
            <Empty hidden={loading}>Sua coleção ainda não tem jogos.</Empty>
          )}
        </Section>

        <Section
          id="radar"
          title="No radar"
          className="rounded-2xl border border-line bg-surface p-4 md:flex md:flex-col md:p-[18px]"
          link={
            <a href="#wishlist" className={LINK}>
              Lista de desejos
            </a>
          }
        >
          <div ref={radarBox} className="relative md:min-h-[168px] md:flex-1">
            {loading && expected.wishes ? (
              <div className="flex flex-col gap-3">
                <Skeletons count={3} className="h-12 rounded-md" />
              </div>
            ) : radar.length ? (
              <ul className="flex flex-col gap-3 md:absolute md:inset-0 md:overflow-hidden">
                {radar.map((g) => (
                  <li key={g.id} data-testid="desejo" className="relative flex items-center gap-3 text-[13px]">
                    <button
                      type="button"
                      onClick={() => actions.edit(g)}
                      aria-label={actions.label(g)}
                      className="absolute -inset-1.5 z-[1] rounded-xl hover:bg-page/60 focus-visible:outline-3 focus-visible:outline-offset-0 focus-visible:outline-accent-ink"
                    />
                    <GameCover game={g} className="w-9 shrink-0 rounded-md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{g.title}</p>
                      <p className="truncate text-muted">{g.platform}</p>
                    </div>
                    <BuyButton game={g} onBuy={actions.buy} />
                  </li>
                ))}
              </ul>
            ) : (
              <Empty hidden={loading}>
                Ainda não há jogos na sua lista. Guarde aqui o próximo que você quer jogar.
              </Empty>
            )}
          </div>
        </Section>
      </div>
    </>
  );
}
