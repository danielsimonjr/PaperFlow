import { defineConfig, type ConfigEnv, type UserConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA, type VitePWAOptions } from 'vite-plugin-pwa';
import path from 'path';

export const DEFAULT_WEB_BUILD_BASE = '/paperflow/editor/';

export function normalizeBasePath(rawBase: string): string {
  const trimmed = rawBase.trim();
  if (trimmed === './' || trimmed === '.') {
    return './';
  }
  if (!trimmed || trimmed === '/') {
    return '/';
  }
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

export function createPwaOptions(base: string): Partial<VitePWAOptions> {
  return {
    registerType: 'autoUpdate',
    includeAssets: ['robots.txt'],
    manifest: {
      id: base,
      name: 'PaperFlow',
      short_name: 'PaperFlow',
      description: 'The Modern PDF Editor for Everyone',
      theme_color: '#1E3A5F',
      background_color: '#F6F3EE',
      display: 'standalone',
      scope: base,
      start_url: base,
      icons: [
        { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        {
          src: 'icons/maskable-icon.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ],
    },
    workbox: {
      // Allow precaching LSTM Tesseract WASM cores (~3.7 MiB) and eng.traineddata.gz (~2.8 MiB)
      maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      globPatterns: [
        '**/*.{js,css,html,ico,png,svg,woff2}',
        'tesseract/lang-data/eng.traineddata.gz',
      ],
      // Precache app shell, pdf.worker.min.js, tesseract/worker.min.js, LSTM cores, and eng.traineddata.gz.
      // Exclude bulk PDF.js cmaps/standard_fonts and non-LSTM legacy Tesseract cores (still served via CacheFirst).
      globIgnores: [
        'pdfjs/**',
        'tesseract/core/tesseract-core.wasm.js',
        'tesseract/core/tesseract-core-simd.wasm.js',
        'tesseract/core/tesseract-core-relaxedsimd.wasm.js',
      ],
      // Skip waiting and claim clients immediately
      skipWaiting: true,
      clientsClaim: true,
      // Clean up outdated caches
      cleanupOutdatedCaches: true,
      // Navigation fallback for SPA
      navigateFallback: `${base}index.html`,
      navigateFallbackDenylist: [/^\/api\//, /\.[^/]+$/],
      runtimeCaching: [
        // Local PDF.js CMaps & standard fonts - cache first for offline reliability
        {
          urlPattern: /\/pdfjs\//,
          handler: 'CacheFirst',
          options: {
            cacheName: 'paperflow-pdfjs-v1',
            expiration: {
              maxEntries: 200,
              maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
            },
          },
        },
        // Local Tesseract OCR worker, WASM cores, and traineddata - cache first
        {
          urlPattern: /\/tesseract\//,
          handler: 'CacheFirst',
          options: {
            cacheName: 'paperflow-tesseract-v1',
            expiration: {
              maxEntries: 20,
              maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
            },
          },
        },
        // Static assets - stale-while-revalidate for fast loading
        {
          urlPattern: /\.(?:js|css)$/,
          handler: 'StaleWhileRevalidate',
          options: {
            cacheName: 'paperflow-static-v1',
            expiration: {
              maxEntries: 100,
              maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
            },
          },
        },
        // Images - cache first with background update
        {
          urlPattern: /\.(?:png|jpg|jpeg|gif|svg|webp|ico)$/,
          handler: 'CacheFirst',
          options: {
            cacheName: 'paperflow-images-v1',
            expiration: {
              maxEntries: 100,
              maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
            },
          },
        },
        // Fonts - cache first (fonts rarely change)
        {
          urlPattern: /\.(?:woff|woff2|ttf|otf|eot)$/,
          handler: 'CacheFirst',
          options: {
            cacheName: 'paperflow-fonts-v1',
            expiration: {
              maxEntries: 20,
              maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
            },
          },
        },
        // PDF documents - cache first for offline access
        {
          urlPattern: /\.pdf$/,
          handler: 'CacheFirst',
          options: {
            cacheName: 'paperflow-pdfs-v1',
            expiration: {
              maxEntries: 20,
              maxAgeSeconds: 60 * 60 * 24 * 90, // 90 days
            },
          },
        },
        // API calls - network first with cache fallback
        {
          urlPattern: /\/api\//,
          handler: 'NetworkFirst',
          options: {
            cacheName: 'paperflow-api-v1',
            expiration: {
              maxEntries: 50,
              maxAgeSeconds: 60 * 5, // 5 minutes
            },
            networkTimeoutSeconds: 10,
          },
        },
      ],
    },
  };
}

export function createViteConfig({ command }: Pick<ConfigEnv, 'command'>): UserConfig {
  // Use relative paths for Electron builds (file:// protocol requires ./)
  const isElectron =
    process.env.ELECTRON === 'true' ||
    Boolean(process.env.npm_lifecycle_event?.includes('electron'));

  const rawBase =
    process.env.VITE_BASE_PATH ??
    (command === 'build' ? DEFAULT_WEB_BUILD_BASE : '/');
  const base = isElectron ? './' : normalizeBasePath(rawBase);

  return {
    base,
    plugins: [
      react(),
      ...(!isElectron ? [VitePWA(createPwaOptions(base))] : []),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        '@components': path.resolve(__dirname, './src/components'),
        '@hooks': path.resolve(__dirname, './src/hooks'),
        '@stores': path.resolve(__dirname, './src/stores'),
        '@lib': path.resolve(__dirname, './src/lib'),
        '@utils': path.resolve(__dirname, './src/utils'),
        '@types': path.resolve(__dirname, './src/types'),
      },
    },
    optimizeDeps: {
      exclude: ['pdfjs-dist'],
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'pdf-engine': ['pdfjs-dist', 'pdf-lib'],
            fourjs: ['@fourjs/core', '@fourjs/ui', '@fourjs/ui/editor'],
            'ui-framework': ['react', 'react-dom', 'react-router'],
            'ui-components': [
              '@radix-ui/react-dialog',
              '@radix-ui/react-dropdown-menu',
              '@radix-ui/react-tabs',
            ],
          },
        },
      },
    },
  };
}

export default defineConfig((env) => createViteConfig(env));
