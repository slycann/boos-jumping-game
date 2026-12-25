import { defineConfig } from 'vite';

// Relative base so the same build works on GitHub Pages (/boos-jumping-game/) and from any folder.
export default defineConfig({
  base: './',
  // Reachable from an iPhone/iPad on the same Wi-Fi (http://<mac>.local:5175) for playtesting.
  server: { host: true, port: 5175, allowedHosts: ['.local', '.ts.net'] },
  build: { target: 'es2022' },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
});
