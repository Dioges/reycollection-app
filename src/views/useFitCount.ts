// Quantos itens de uma lista cabem na altura que sobra a uma caixa, no computador. A caixa recebe a altura do
// que está em volta (ex.: o cartão vizinho da mesma linha da grade), e a lista dentro dela fica solta (absolute),
// para não esticar a caixa: assim a conta não vira um ciclo. No celular os cartões ficam um embaixo do outro e
// vale o mínimo. Devolve a ref da caixa e a contagem.
import { useEffect, useRef, useState } from 'react';

const DESKTOP = '(min-width: 768px)';

// itemHeight e gap em px, como no CSS da lista.
export function useFitCount(min: number, max: number, itemHeight: number, gap: number) {
  const box = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(min);
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const desktop = matchMedia(DESKTOP);
    const measure = () => {
      const fit = Math.floor((element.clientHeight + gap) / (itemHeight + gap));
      setCount(desktop.matches ? Math.max(min, Math.min(max, fit)) : min);
    };
    // O observador avisa logo ao começar a observar e a cada mudança de tamanho (janela, outro cartão que cresceu).
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    desktop.addEventListener('change', measure);
    return () => {
      observer.disconnect();
      desktop.removeEventListener('change', measure);
    };
  }, [min, max, itemHeight, gap]);
  return { box, count };
}
