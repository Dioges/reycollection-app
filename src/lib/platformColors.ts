// Cores das plataformas, num lugar só. Cada plataforma tem uma cor-âncora (inspirada na identidade do console; não
// é a cor oficial). As variantes de cada tema saem dela por conta, com o contraste garantido (platformColors.test.ts):
//   barra e ponto: 3:1 contra o cartão (o mínimo para gráficos); tag (fundo e texto): 4,5:1 (o mínimo para texto).
// Plataforma nova de verdade: uma linha em ANCHORS. Sem cor própria, vale a neutra (OTHER). Função pura.
import { canonicalPlatform, platformType } from './platforms';

// O nome é o canônico (o primeiro de cada item de PLATFORM_GROUPS), o mesmo gravado nos jogos.
// Sem conflito com as cores de status: nenhuma âncora fica perto do verde de "Finalizado" nem do âmbar do app.
export const ANCHORS: Readonly<Record<string, string>> = {
  PlayStation: '#8F8A7E',
  'PlayStation 2': '#263F8C',
  'PlayStation 3': '#4B5878',
  'PlayStation 4': '#5B6FD0',
  'PlayStation 5': '#3478F6',
  'PlayStation Portable': '#2F6F8F',
  'PlayStation Vita': '#5AB0D6',
  Xbox: '#527D37',
  'Xbox 360': '#8AB83F',
  'Xbox One': '#107C10',
  'Xbox Series X|S': '#2A9D8F',
  'Nintendo Entertainment System': '#A64B52',
  'Super Nintendo Entertainment System': '#B79BD6',
  'Nintendo 64': '#9A7B2C',
  'Nintendo GameCube': '#6754B8',
  Wii: '#6FA6A0',
  'Wii U': '#0E8FB5',
  'Nintendo Switch': '#E53945',
  'Nintendo Switch 2': '#B91C36',
  'Game Boy': '#87954D',
  'Game Boy Advance': '#A06CC0',
  'Nintendo DS': '#B3869C',
  'Nintendo 3DS': '#D2687C',
  'Mega Drive/Genesis': '#3B4A6B',
  'Sega Saturn': '#3E87C9',
  Dreamcast: '#E68A38',
  PC: '#64748B',
};
export const OTHER = '#9CA3AF';

// Fundos de comparação: o cartão em cada tema (--rc-surface em index.css).
export const SURFACE = { light: '#ffffff', dark: '#20252d' } as const;

export interface TagColors {
  bg: string;
  fg: string;
}
export interface PlatformColor {
  bar: { light: string; dark: string };
  tag: { light: TagColors; dark: TagColors };
}

const BAR_CONTRAST = 3;
const TAG_CONTRAST = 4.5;

type Rgb = [number, number, number];
const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
const toHex = (rgb: Rgb) =>
  `#${rgb
    .map((v) =>
      Math.round(Math.max(0, Math.min(1, v)) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

const luminance = (hex: string) => {
  const [r, g, b] = toRgb(hex).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function toHsl([r, g, b]: Rgb): Rgb {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function fromHsl([h, s, l]: Rgb): Rgb {
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number) => {
    const x = (t + 1) % 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return [channel(h + 1 / 3), channel(h), channel(h - 1 / 3)];
}

// Escurece (direction -1) ou clareia (+1) a cor, na mesma matiz, só até chegar ao contraste pedido.
function adjust(hex: string, direction: -1 | 1, against: string, needed: number): string {
  if (contrast(hex, against) >= needed) return hex;
  const [h, s, l0] = toHsl(toRgb(hex));
  let l = l0;
  let result = hex;
  while (contrast(result, against) < needed && l > 0 && l < 1) {
    l += direction * 0.01;
    result = toHex(fromHsl([h, s, l]));
  }
  return result;
}

const mix = (color: string, base: string, share: number): string => {
  const [a, b] = [toRgb(color), toRgb(base)];
  return toHex(a.map((v, i) => v * share + b[i] * (1 - share)) as Rgb);
};

export function deriveColor(anchor: string): PlatformColor {
  const lightBg = mix(anchor, SURFACE.light, 0.14);
  const darkBg = mix(anchor, SURFACE.dark, 0.22);
  return {
    bar: {
      light: adjust(anchor, -1, SURFACE.light, BAR_CONTRAST),
      dark: adjust(anchor, 1, SURFACE.dark, BAR_CONTRAST),
    },
    tag: {
      light: { bg: lightBg, fg: adjust(anchor, -1, lightBg, TAG_CONTRAST) },
      dark: { bg: darkBg, fg: adjust(anchor, 1, darkBg, TAG_CONTRAST) },
    },
  };
}

const cache = new Map<string, PlatformColor>();

// A cor da plataforma (nome gravado no jogo, canônico ou não). PC, Mac e Linux dividem a cor do PC.
export function platformColor(platform: unknown): PlatformColor {
  const name = canonicalPlatform(platform);
  const anchor = ANCHORS[name] ?? (platformType(name) === 'pc' ? ANCHORS.PC : OTHER);
  let color = cache.get(anchor);
  if (!color) {
    color = deriveColor(anchor);
    cache.set(anchor, color);
  }
  return color;
}
