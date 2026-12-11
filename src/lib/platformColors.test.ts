import { describe, expect, it } from 'vitest';
import { ANCHORS, contrast, deriveColor, OTHER, platformColor, SURFACE } from './platformColors';
import { PLATFORM_GROUPS } from './platforms';

// Plataformas da lista que ficam de propósito com a cor neutra (sem identidade definida).
const NEUTRAL = new Set([
  'Sega Master System',
  'Atari 7800',
  'Atari XEGS',
  'Amstrad GX4000',
  'TurboGrafx-16/PC Engine',
  'Neo Geo',
  'Neo Geo CD',
  'Sega CD',
  'Sega Game Gear',
  'Atari Lynx',
  '3DO Interactive Multiplayer',
  'Atari Jaguar',
  'Philips CD-i',
  'Game Boy Color',
  'Virtual Boy',
  'Neo Geo Pocket Color',
  'WonderSwan Color',
  'N-Gage',
]);
const names = PLATFORM_GROUPS.flatMap(([, systems]) => systems.map(([first]) => first));

describe('platformColors', () => {
  it('toda plataforma da lista tem cor própria ou está na lista neutra conhecida', () => {
    for (const name of names) expect(name in ANCHORS || NEUTRAL.has(name), name).toBe(true);
    for (const name of Object.keys(ANCHORS)) expect([...names, 'PC'], name).toContain(name);
  });

  it('barra com 3:1 e tag com 4,5:1 nos dois temas, para todas as cores', () => {
    for (const anchor of [...Object.values(ANCHORS), OTHER]) {
      const { bar, tag } = deriveColor(anchor);
      expect(contrast(bar.light, SURFACE.light), anchor).toBeGreaterThanOrEqual(3);
      expect(contrast(bar.dark, SURFACE.dark), anchor).toBeGreaterThanOrEqual(3);
      expect(contrast(tag.light.fg, tag.light.bg), anchor).toBeGreaterThanOrEqual(4.5);
      expect(contrast(tag.dark.fg, tag.dark.bg), anchor).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('as âncoras já boas ficam como estão; as fracas mudam só o necessário', () => {
    expect(deriveColor('#3478F6').bar.light.toLowerCase()).toBe('#3478f6');
    expect(deriveColor('#8AB83F').bar.light).not.toBe('#8ab83f'); // verde claro demais no fundo branco
  });

  it('nomes antigos e variantes caem na mesma cor; desconhecida e celular usam a neutra', () => {
    expect(platformColor('PS5')).toBe(platformColor('PlayStation 5'));
    expect(platformColor('Linux')).toBe(platformColor('PC'));
    expect(platformColor('Plataforma Inventada')).toBe(platformColor('Outro'));
    expect(platformColor('Neo Geo')).toBe(platformColor('Outro'));
  });

  it('nenhuma cor se confunde com o verde de "Finalizado" nem com o âmbar do app (ΔE de pelo menos 12)', () => {
    const lab = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => {
        const v = parseInt(hex.slice(i, i + 2), 16) / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
      const f = (t: number) => (t > 0.008856 ? t ** (1 / 3) : 7.787 * t + 16 / 116);
      const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
      const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
      const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
      return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
    };
    const delta = (a: string, b: string) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
    for (const [name, anchor] of Object.entries(ANCHORS)) {
      expect(delta(anchor, '#2e8b47'), name).toBeGreaterThan(12);
      expect(delta(anchor, '#f4c752'), name).toBeGreaterThan(12);
    }
  });
});
