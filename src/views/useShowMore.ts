// Mostra uma lista grande aos poucos: primeiro PAGE itens; quando a pessoa rola até perto do fim, mais PAGE.
// Com centenas de jogos, desenhar todos os cartões de uma vez deixava a Coleção lenta no celular (a tela demorava
// a aparecer e cada letra digitada na busca travava). Assim o navegador só monta o que está perto da tela.
import { useEffect, useRef, useState } from 'react';

// 60 cabe certinho nas grades de 2, 3, 5 e 6 colunas: a última linha nunca fica pela metade.
export const PAGE = 60;

// resetKey: quando muda (outro filtro, outra busca), volta a mostrar só a primeira página.
// Devolve quantos itens mostrar e a ref do marcador que fica depois do último item.
export function useShowMore(total: number, resetKey: string) {
  const [shown, setShown] = useState({ key: resetKey, count: PAGE });
  // Ajuste durante a renderização (e não num efeito), para a lista nunca aparecer com a contagem antiga.
  if (shown.key !== resetKey) setShown({ key: resetKey, count: PAGE });
  const count = shown.key === resetKey ? shown.count : PAGE;
  const more = count < total;

  const marker = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const element = marker.current;
    if (!more || !element) return;
    // rootMargin: começa a montar a próxima página uns 800 px antes de o fim aparecer, para a rolagem não parar.
    // A cada página nova o efeito roda de novo e o observador avisa outra vez se o marcador ainda está perto.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setShown((s) => ({ ...s, count: s.count + PAGE }));
      },
      { rootMargin: '800px 0px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [more, count]);

  return { count, more, marker };
}
