import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { buildGameSource, fragFiles } from './scripts/game-source.mjs';

function sunslideGamePlugin() {
  const virtualId = '\0sunslide-game';
  return {
    name: 'sunslide-game-concat',
    resolveId(id) {
      if (id === 'virtual:sunslide-game') return virtualId;
    },
    load(id) {
      if (id !== virtualId) return;
      const texts = fragFiles().map((file) => {
        // Register each fragment so `npm run dev` reloads when one is edited.
        this.addWatchFile(file);
        return readFileSync(file, 'utf8');
      });
      return buildGameSource(texts);
    },
  };
}

export default defineConfig({
  base: '/sunslide/',
  plugins: [sunslideGamePlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('postprocessing')) return 'three-post';
          if (id.includes('node_modules/three')) return 'three';
        },
      },
    },
  },
  test: {
    include: ['src/**/*.test.js', 'tests/unit/**/*.test.js'],
    coverage: {
      provider: 'v8',
      include: ['src/logic/**/*.js'],
      thresholds: {
        lines: 80,
        functions: 70,
        branches: 75,
        statements: 80,
      },
    },
  },
});