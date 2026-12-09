// Aplica o tema antes de o React carregar, para a página não piscar clara quando o tema é escuro.
// Mesma regra do app atual: a escolha salva em rey-theme; sem escolha, a preferência do sistema.
// Fica num arquivo (e não dentro do index.html) porque a política de segurança do site (vercel.json) só deixa
// rodar scripts do próprio site, nunca código escrito direto na página.
try {
  var tema = localStorage.getItem('rey-theme');
  if (tema === 'dark' || (!tema && matchMedia('(prefers-color-scheme: dark)').matches))
    document.documentElement.classList.add('dark');
} catch {}
