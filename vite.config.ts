/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

export default defineConfig({
  base: '/',
  // basicSsl: self-signed HTTPS for the dev server, so a phone on the same Wi-Fi
  // gets a secure context (crypto.randomUUID, clipboard). Not used by `vite build`.
  plugins: [react(), tailwindcss(), basicSsl()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
