import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const env =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};

const isWindows = env.TAURI_ENV_PLATFORM === 'windows';

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  build: {
    // Tauri uses Chromium on Windows and WebKit on macOS/Linux.
    target: isWindows ? 'chrome105' : 'safari13',
    minify: env.TAURI_ENV_DEBUG ? false : 'esbuild',
    sourcemap: Boolean(env.TAURI_ENV_DEBUG),
  },
});
