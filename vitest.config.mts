import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

function frontendProject(name: string) {
  return {
    plugins: [react()],
    test: {
      name,
      root: fromRoot(`./apps/${name}`),
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: [fromRoot('./test/unit/frontend-setup.ts')],
      restoreMocks: true,
    },
  };
}

export default defineConfig({
  test: {
    projects: [
      frontendProject('app'),
      frontendProject('dashboard-app'),
      frontendProject('office-app'),
      {
        resolve: {
          alias: {
            '@eps-nibiru/analytics': fromRoot('./libs/analytics/src'),
            '@eps-nibiru/common': fromRoot('./libs/common/src'),
            '@eps-nibiru/eps-db': fromRoot('./libs/eps-db/src'),
            '@eps-nibiru/openai': fromRoot('./libs/openai/src'),
          },
        },
        test: {
          name: 'backend',
          root: fromRoot('.'),
          environment: 'node',
          include: ['test/unit/backend/**/*.test.ts'],
          setupFiles: [fromRoot('./test/unit/backend-setup.ts')],
          restoreMocks: true,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['apps/*/src/**/*.{ts,tsx}', 'libs/*/src/**/*.ts'],
      exclude: ['**/*.test.{ts,tsx}', '**/main.ts', '**/main.tsx', '**/migrations/**', '**/interfaces/**', '**/dtos/**'],
      reporter: ['text-summary', 'html'],
    },
  },
});
