// Vercel Web Analytics, como no app antigo (js/analytics.js): conta visitas sem cookies e sem guardar dados
// pessoais. O script é servido pelo próprio Vercel, no mesmo endereço do site (por isso a política de segurança
// do vercel.json não precisa liberar nada), e só existe no site publicado com o Analytics ligado no painel.
// Fora dele (npm run dev, preview local, testes) não é carregado.
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

declare global {
  interface Window {
    va?: (...args: unknown[]) => void;
    vaq?: unknown[][];
  }
}

export function startAnalytics() {
  if (import.meta.env.MODE !== 'production' || LOCAL_HOSTS.has(location.hostname)) return;
  // Fila para eventos enviados antes de o script terminar de carregar.
  window.va ??= (...args) => (window.vaq ??= []).push(args);
  const script = document.createElement('script');
  script.defer = true;
  script.src = '/_vercel/insights/script.js';
  document.head.append(script);
}
