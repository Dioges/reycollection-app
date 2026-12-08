// Teste de fumaça: o componente principal renderiza. renderToString gera o HTML sem precisar de um navegador
// (nem de um DOM simulado), o que basta para conferir que a montagem do app não quebra.
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('mostra o nome do app', () => {
    const html = renderToString(<App />);
    expect(html).toContain('Rey Collection');
    expect(html).toContain('EM CONSTRUÇÃO');
  });
});
