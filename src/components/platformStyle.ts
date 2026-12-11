// As cores da plataforma como variáveis CSS (--pl-*), para as classes plat-bar e plat-tag (index.css).
import type { CSSProperties } from 'react';
import { platformColor } from '@/lib/platformColors';

export function platformStyle(platform: unknown): CSSProperties {
  const { bar, tag } = platformColor(platform);
  return {
    '--pl-bar-l': bar.light,
    '--pl-bar-d': bar.dark,
    '--pl-bg-l': tag.light.bg,
    '--pl-fg-l': tag.light.fg,
    '--pl-bg-d': tag.dark.bg,
    '--pl-fg-d': tag.dark.fg,
  } as CSSProperties;
}
