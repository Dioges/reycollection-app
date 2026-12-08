// Botão de tema. O nome acessível diz o que o clique faz ("Usar tema escuro"), não o estado atual.
import { Icon } from '@/components/Icon';
import { useTheme } from './theme';

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const next = theme === 'dark' ? 'claro' : 'escuro';
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`Usar tema ${next}`}
      title={`Tema ${next}`}
      className={className}
    >
      <Icon name={theme === 'dark' ? 'sol' : 'lua'} />
    </button>
  );
}
