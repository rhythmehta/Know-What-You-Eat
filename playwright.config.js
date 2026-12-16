import { defineConfig } from '@playwright/test';

// Run the actual production build, served on localhost over HTTPS.
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.js',
  outputDir: './test-results/raw',
  // Stereo and desktop views share the software GPU in headless environments.
  workers: 1,
  timeout: 120_000,
  use: {
    baseURL: 'https://localhost:4173',
    ignoreHTTPSErrors: true,
    launchOptions: {
      // Software WebGL so the tests also run on machines without a GPU.
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
      ],
    },
    viewport: { width: 1280, height: 720 },
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'https://localhost:4173',
    ignoreHTTPSErrors: true,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
