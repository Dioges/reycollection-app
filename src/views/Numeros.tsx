// Tela "Seus números": gastos por ano e por plataforma, finalizados por ano, a fila, a nota média e a mídia.
import { BarList, type ChartItem, ColumnChart } from '@/components/Charts';
import { PageHeader } from '@/components/PageHeader';
import { PlatformDot } from '@/components/PlatformDot';
import { Skeleton, Skeletons } from '@/components/Skeleton';
import { loadingShape } from '@/data/loadingShape';
import { useCollection } from '@/data/useCollection';
import { money, plural, todayLocal } from '@/lib/format';
import { collectionStats, describeMonths, type Group, NO_DATE } from '@/lib/stats';
import type { ReactNode } from 'react';

const games = (g: Group) => plural(g.count, 'jogo', 'jogos');
const decimal = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
// "R$ 1.399" no gráfico (sem centavos, cabe na coluna); o valor exato fica na dica.
const shortMoney = (n: number) =>
  n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

const MAX_COLUMNS = 6;
const MAX_BARS = 5;

// Anos em ordem cronológica, no máximo MAX_COLUMNS; os mais antigos viram "Antes". "Sem data" fica fora do gráfico.
function yearColumns(groups: Group[], value: (g: Group) => number, text: (g: Group) => string): ChartItem[] {
  const years = groups.filter((g) => g.key !== NO_DATE); // vêm do mais recente para o mais antigo
  const shown = years.length > MAX_COLUMNS ? years.slice(0, MAX_COLUMNS - 1) : years;
  const rest = years.slice(shown.length);
  const item = (g: Group, extra: Partial<ChartItem> = {}): ChartItem => ({
    key: g.key,
    label: g.key,
    value: value(g),
    valueText: text(g),
    detail: `${money(g.total)} · ${games(g)}`,
    ...extra,
  });
  const columns = shown.map((g, i) => item(g, { highlight: i === 0 })).reverse();
  if (rest.length) {
    const sum = { key: 'Antes', total: 0, count: 0 };
    rest.forEach((g) => ((sum.total += g.total), (sum.count += g.count)));
    columns.unshift(item(sum, { muted: true }));
  }
  return columns;
}

function Panel({
  title,
  aside,
  className = '',
  children,
}: {
  title: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const id = `painel-${title.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <section
      aria-labelledby={id}
      className={`flex flex-col gap-3.5 rounded-2xl border border-line bg-surface p-4 md:p-5 ${className}`}
    >
      <div className="flex items-baseline gap-3">
        <h2 id={id} className="font-display text-base font-extrabold">
          {title}
        </h2>
        {aside && <span className="ml-auto text-[13px] text-muted">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

// hidden: enquanto a coleção carrega, a mensagem ocupa o lugar dela sem aparecer (a página não pula quando chega).
const Empty = ({ hidden = false, children }: { hidden?: boolean; children: ReactNode }) => (
  <p className={`text-sm text-muted ${hidden ? 'invisible' : ''}`}>{children}</p>
);

export function Numeros() {
  const { games: list, status } = useCollection();
  const loading = status === 'connecting';
  const skeleton = loading && loadingShape().owned; // blocos de carregamento só se a coleção tinha jogos
  const stats = collectionStats(list, todayLocal());
  const { rating, media, backlog } = stats;
  const spent = stats.spendingByYear.reduce((sum, g) => sum + g.total, 0);
  const undatedSpending = stats.spendingByYear.find((g) => g.key === NO_DATE);
  const undatedFinished = stats.finishedByYear.find((g) => g.key === NO_DATE);
  const spendingColumns = yearColumns(
    stats.spendingByYear,
    (g) => g.total,
    (g) => shortMoney(g.total),
  );
  const finishedColumns = yearColumns(
    stats.finishedByYear,
    (g) => g.count,
    (g) => String(g.count),
  ).map((i) => ({
    ...i,
    detail: `${i.label}: ${i.valueText} ${i.value === 1 ? 'jogo' : 'jogos'}`,
  }));

  const platforms = stats.spendingByPlatform;
  const bars: ChartItem[] = platforms.slice(0, platforms.length > MAX_BARS ? MAX_BARS - 1 : MAX_BARS).map((g) => ({
    key: g.key,
    label: g.key,
    platform: g.key,
    value: g.total,
    valueText: money(g.total),
    detail: `${g.key}: ${money(g.total)} · ${games(g)}`,
  }));
  const others = platforms.slice(bars.length);
  if (others.length) {
    const total = others.reduce((sum, g) => sum + g.total, 0);
    const label = `Outras (${others.length})`;
    bars.push({
      key: 'outras',
      label,
      value: total,
      valueText: money(total),
      detail: `${label}: ${money(total)}`,
      muted: true,
    });
  }

  const owned = media.physical + media.digital;
  const physicalShare = owned ? Math.round((media.physical / owned) * 100) : 0;
  let pace: string;
  if (!backlog.queue) pace = 'Nenhum jogo esperando na fila.';
  else if (backlog.months === null)
    pace = 'Finalize jogos (com a data de término) para ver em quanto tempo a fila acaba.';
  else
    pace = `No ritmo dos últimos 12 meses (${plural(backlog.finishedLastYear, 'jogo finalizado', 'jogos finalizados')}), a fila acaba em ${describeMonths(backlog.months)}.`;

  return (
    <>
      <PageHeader title="Seus números" subtitle="O que a sua coleção diz sobre você." />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Panel title="Gastos por ano" aside={spent > 0 && `Total ${money(spent)}`} className="md:col-span-2">
          {skeleton ? (
            <Skeleton className="h-[166px] md:h-[182px]" />
          ) : stats.spendingByYear.length ? (
            <>
              {spendingColumns.length > 0 && (
                <ColumnChart label="Gastos por ano" color="bg-ink" items={spendingColumns} />
              )}
              {undatedSpending && (
                <p className="text-xs text-muted">
                  Sem data de compra: {money(undatedSpending.total)} em {games(undatedSpending)}.
                </p>
              )}
            </>
          ) : (
            <Empty hidden={loading}>Informe o valor pago dos jogos para ver quanto gastou em cada ano.</Empty>
          )}
        </Panel>

        <section
          aria-labelledby="painel-fila"
          className="flex flex-col gap-2 rounded-2xl bg-rail p-4 text-white dark:ring-1 dark:ring-line-strong md:p-5"
          data-testid="fila"
        >
          <h2 id="painel-fila" className="font-display text-base font-extrabold">
            Fila “Quero jogar”
          </h2>
          <p className="mt-2 font-display text-5xl leading-none font-extrabold text-accent">{backlog.queue}</p>
          <p className="text-[13px] leading-relaxed text-rail-muted">
            {pace}
            {backlog.paused > 0 && ` Há também ${plural(backlog.paused, 'jogo pausado', 'jogos pausados')}.`}
          </p>
        </section>

        <Panel title="Gastos por plataforma">
          {skeleton ? (
            <div className="flex flex-col gap-3">
              <Skeletons count={4} className="h-8 rounded-md" />
            </div>
          ) : bars.length ? (
            <BarList
              label="Gastos por plataforma"
              items={bars}
              before={(item) => !item.muted && <PlatformDot platform={item.key} />}
            />
          ) : (
            <Empty hidden={loading}>Informe o valor pago dos jogos para ver os gastos por plataforma.</Empty>
          )}
        </Panel>

        <Panel title="Finalizados por ano">
          {skeleton ? (
            <Skeleton className="h-[166px] md:h-[182px]" />
          ) : stats.finishedByYear.length ? (
            <>
              {finishedColumns.length > 0 && (
                <ColumnChart label="Finalizados por ano" color="bg-progress" items={finishedColumns} />
              )}
              {undatedFinished && (
                <p className="text-xs text-muted" data-testid="finalizados-sem-data">
                  {plural(undatedFinished.count, 'jogo finalizado', 'jogos finalizados')} sem data. Preencha “Finalizado
                  em” na edição para {undatedFinished.count === 1 ? 'ele entrar' : 'eles entrarem'} no gráfico.
                </p>
              )}
            </>
          ) : (
            <Empty hidden={loading}>Nenhum jogo finalizado ainda.</Empty>
          )}
        </Panel>

        <Panel title="Nota média e mídia">
          <p className="flex items-baseline gap-2" data-testid="nota-media">
            <span className="font-display text-[44px] leading-none font-extrabold">
              {rating.average === null ? '—' : decimal(rating.average)}
            </span>
            <span className="flex flex-col text-[13px] text-muted">
              {rating.count ? (
                <>
                  <span>de 10</span>
                  <span>{plural(rating.count, 'jogo com nota', 'jogos com nota')}</span>
                </>
              ) : (
                'Nenhum jogo com nota ainda.'
              )}
            </span>
          </p>
          <div className="mt-auto flex flex-col gap-1.5">
            <div
              role="img"
              aria-label={`${plural(media.physical, 'jogo físico', 'jogos físicos')} e ${plural(media.digital, 'digital', 'digitais')}`}
              className="flex h-3 gap-[2px] overflow-hidden rounded-[4px] bg-line"
            >
              {media.physical > 0 && <span className="bg-ink" style={{ width: `${physicalShare}%` }} />}
              {media.digital > 0 && <span className="flex-1 bg-accent-ink" />}
            </div>
            <p className="flex text-[13px]" data-testid="midia">
              <span>
                <b>{media.physical}</b> {media.physical === 1 ? 'físico' : 'físicos'} ({physicalShare}%)
              </span>
              <span className="ml-auto">
                <b>{media.digital}</b> {media.digital === 1 ? 'digital' : 'digitais'} ({owned ? 100 - physicalShare : 0}
                %)
              </span>
            </p>
          </div>
        </Panel>
      </div>
    </>
  );
}
