import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

function resolveAllowedHosts(): string[] {
  const hosts = new Set<string>([
    'localhost',
    '127.0.0.1',
    '[::1]',
    '.europe-west1.run.app',
    '.aistudio.google.com',
  ]);

  const rawLists = [
    process.env.VITE_ALLOWED_HOSTS,
    process.env.ALLOWED_HOSTS,
  ];
  for (const raw of rawLists) {
    if (!raw) continue;
    for (const entry of raw.split(',')) {
      const host = entry.trim();
      if (host) hosts.add(host);
    }
  }

  const urls = [
    process.env.APP_URL,
    process.env.DEV_APP_URL,
    process.env.SHARED_APP_URL,
  ];
  for (const rawUrl of urls) {
    if (!rawUrl) continue;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.hostname) hosts.add(parsed.hostname);
    } catch {
      // Ignore placeholder or malformed URL values
    }
  }

  return Array.from(hosts);
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (
                id.includes('/react/') ||
                id.includes('/react-dom/') ||
                id.includes('/scheduler/')
              ) {
                return 'vendor-react';
              }
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
              if (id.includes('pdfjs-dist')) {
                return 'pdf';
              }
              return 'vendor';
            }
            if (
              id.includes('/src/components/StageCanvas') ||
              id.includes('/src/components/canvas/') ||
              id.includes('/src/hooks/canvas/')
            ) {
              return 'stage-canvas';
            }
            if (
              id.includes('/src/components/PropertyInspector') ||
              id.includes('/src/components/inspector/')
            ) {
              return 'property-inspector';
            }
            if (id.includes('/src/data/defaultCatalog')) {
              return 'catalog-data';
            }
          },
        },
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      allowedHosts: resolveAllowedHosts(),
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
