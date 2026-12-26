import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://fabricadehielos.cl',
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'always' },
  compressHTML: true,
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
});
