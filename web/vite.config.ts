import { fileURLToPath, URL } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

const file = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig(({ command, mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env };
  // The build for the public address ("--mode public") has demo mode off. It needs to be told where the game server
  // is (IKI-30-R7), and it is built without the stand-in, the simulated players and the demo controls: their files
  // are swapped for empty ones here, so that the composition file stays the one place that chooses (IKI-51-R17).
  const withoutDemo = command === 'build' && env.VITE_DEMO === 'false';
  if (withoutDemo && !(env.VITE_API_BASE_URL && env.VITE_HUB_BASE_URL))
    throw new Error('A build with demo mode off needs VITE_API_BASE_URL and VITE_HUB_BASE_URL: the address of the game server.');
  return {
    plugins: [vue()],
    resolve: {
      alias: [
        ...(withoutDemo ? [
          { find: /^.*\/demo\/demoMatchServer$/, replacement: file('./src/infrastructure/demo/noDemo.ts') },
          { find: /^.*\/(DemoPanel|DemoMarker)\.vue$/, replacement: file('./src/presentation/Nothing.vue') },
        ] : []),
        { find: '@', replacement: file('./src') },
      ],
    },
    server: { port: 5175, strictPort: true },
    test: { environment: 'jsdom', include: ['src/**/*.spec.ts', 'tools/**/*.spec.mjs'] },
  };
});
