import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// 打成单个 HTML：任何静态托管丢上去就能玩，也能直接双击打开。
export default defineConfig({ base: './', plugins: [viteSingleFile({ removeViteModuleLoader: true })], build: { target: 'es2020', assetsInlineLimit: 1e8, chunkSizeWarningLimit: 4000 } });
