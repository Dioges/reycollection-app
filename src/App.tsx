// Tela provisória da fase 1: só prova que React, TypeScript e Tailwind estão funcionando juntos.
// As telas de verdade chegam na fase 4, reproduzindo o visual do app atual.
export default function App() {
  return (
    <main className="grid min-h-screen place-items-center bg-stone-50 p-6 text-stone-800">
      <div className="max-w-md text-center">
        <p className="text-xs font-bold tracking-[0.2em] text-stone-400">EM CONSTRUÇÃO</p>
        <h1 className="mt-2 font-sans text-3xl font-bold tracking-tight">
          Rey Collection<span className="text-amber-400">.</span>
        </h1>
        <p className="mt-3 text-sm text-stone-500">
          A nova versão do app, em React. Enquanto isso, a coleção continua no app atual.
        </p>
      </div>
    </main>
  );
}
