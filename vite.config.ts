/// <reference types="vitest/config" />
// Configuração do Vite (servidor de desenvolvimento e build) e do Vitest (testes), que usa a mesma config.
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // "@/lib/model" em vez de "../../lib/model": o mesmo atalho está em tsconfig.app.json (paths).
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
