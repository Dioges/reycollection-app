// A marca num lugar só: nome, slogan, endereços e cores. O título da página, o backup e o manifesto do PWA
// (vite.config.ts) leem daqui. O index.html não importa TypeScript: o teste brand.test.ts confere que ele bate.
export const BRAND = {
  name: 'Collection Era',
  tagline: 'Your collection. Your era.',
  description: 'Organize, acompanhe e aproveite sua coleção de jogos.',
  host: 'collectionera.vercel.app',
  // A marca e o endereço de antes: o app avisa quem ainda abre por lá (MovedBanner).
  legacyName: 'Rey Collection',
  legacyHost: 'rey-collection.vercel.app',
  themeColor: '#11151c',
  backgroundColor: '#f7f7f5',
} as const;

export const isLegacyHost = (hostname: string) => hostname === BRAND.legacyHost;

// Endereço novo da mesma página (mantém a tela, o hash).
export const newAddress = (hash: string) => `https://${BRAND.host}/${hash}`;
