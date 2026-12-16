import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';

// Stage 2's secure local server works over Wi-Fi and the Quest USB reverse port.
export default defineConfig({
  base: './',
  build: { license: { fileName: 'THIRD-PARTY-NOTICES.md' } },
  plugins: [basicSsl()],
  server: { host: true, port: 5173, strictPort: true },
  preview: { host: 'localhost' },
});
