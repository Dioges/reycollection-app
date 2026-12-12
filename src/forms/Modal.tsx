// Janela modal com o <dialog> nativo: showModal() prende o foco dentro dela, escurece o fundo e fecha com Esc.
// O componente só existe enquanto a janela está aberta (quem usa decide quando montá-lo).
// variant: "pagina" ocupa a tela toda no celular (formulário); "folha" sobe de baixo no celular (ação curta).
import { type ReactNode, type RefObject, useEffect, useRef } from 'react';

const VARIANTS = {
  pagina:
    'max-md:m-0 max-md:h-dvh max-md:max-h-none max-md:w-full max-md:max-w-none max-md:rounded-none md:w-[min(640px,calc(100vw-48px))]',
  folha:
    'max-md:mt-auto max-md:mb-0 max-md:w-full max-md:max-w-none max-md:rounded-b-none md:w-[min(440px,calc(100vw-48px))]',
};

export function Modal({
  labelledBy,
  onClose,
  initialFocus,
  variant = 'pagina',
  children,
}: {
  labelledBy: string;
  onClose: () => void;
  initialFocus?: RefObject<HTMLElement | null>;
  variant?: keyof typeof VARIANTS;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    // O foco vai direto ao primeiro campo útil, no mesmo instante em que a janela abre (sem atraso que pudesse
    // tirar o foco de um campo que a pessoa já escolheu).
    // Sem campo indicado, o foco fica na própria janela: nenhum campo recebe o cursor ao abrir.
    (initialFocus?.current ?? element).focus();
    return () => element.close();
  }, [initialFocus]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={labelledBy}
      tabIndex={-1}
      // Esc: em vez de o navegador fechar sozinho, quem abriu desmonta a janela.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={`m-auto focus:outline-none max-h-[min(90dvh,860px)] overflow-y-auto rounded-2xl bg-surface p-0 text-ink shadow-2xl backdrop:bg-[#0b0e13]/60 backdrop:backdrop-blur-[2px] ${VARIANTS[variant]}`}
    >
      {children}
    </dialog>
  );
}
