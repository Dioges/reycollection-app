// Carrossel com a rolagem nativa do navegador: a faixa de cartões rola na horizontal e o CSS (scroll-snap) faz cada
// cartão parar encaixado. Assim o arrastar com o dedo, a roda do mouse e o trackpad já funcionam sem biblioteca.
// Este hook só descobre qual cartão está na tela (para o contador e as setas) e rola até um cartão pelas setas.
import { useCallback, useLayoutEffect, useRef, useState } from 'react';

export function useCarousel(count: number) {
  const track = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState(0);

  // O cartão atual é o que começa mais perto da posição da rolagem. No fim da faixa o último cartão não consegue
  // encostar na borda esquerda (não há mais o que rolar), então "chegou ao fim" também conta como o último.
  const sync = useCallback(() => {
    const element = track.current;
    if (!element) return;
    const slides = Array.from(element.children) as HTMLElement[];
    const atEnd = element.scrollLeft + element.clientWidth >= element.scrollWidth - 2;
    let nearest = 0;
    slides.forEach((slide, i) => {
      const best = slides[nearest]!;
      if (Math.abs(slide.offsetLeft - element.scrollLeft) < Math.abs(best.offsetLeft - element.scrollLeft)) nearest = i;
    });
    setCurrent(atEnd ? slides.length - 1 : nearest);
  }, []);

  // Recalcula quando a quantidade muda (um jogo foi finalizado e saiu da faixa).
  useLayoutEffect(sync, [sync, count]);

  // A rolagem dispara muitos eventos por segundo: um cálculo por quadro de tela basta.
  useLayoutEffect(() => {
    const element = track.current;
    if (!element) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sync);
    };
    element.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [sync]);

  // A suavidade vem do CSS (scroll-smooth), que é desligado para quem pede menos movimento no sistema.
  const go = (index: number) => {
    const element = track.current;
    const slide = element?.children[index] as HTMLElement | undefined;
    if (element && slide) element.scrollTo({ left: slide.offsetLeft });
  };

  const index = Math.min(current, count - 1);
  return { track, index, prev: () => go(index - 1), next: () => go(index + 1) };
}
