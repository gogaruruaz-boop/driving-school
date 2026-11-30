import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@next/next/no-img-element': 'off',
      // App Router project (no pages/ directory); plain <a> is used only for file downloads from route handlers.
      '@next/next/no-html-link-for-pages': 'off',
    },
  },
  {
    // Server components render once per request, so reading the clock there is intended.
    // Client components use useNow() from src/lib/use-now.ts instead.
    files: ['src/app/**/*.tsx', 'src/components/portal/lesson-card.tsx', 'src/components/instructor/lesson-row.tsx', 'src/components/site/availability-indicator.tsx'],
    ignores: ['src/app/**/error.tsx'],
    rules: { 'react-hooks/purity': 'off' },
  },
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts', 'public/sw.js', 'playwright-report/**', 'test-results/**']),
]);
