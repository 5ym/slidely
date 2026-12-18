import { resolve } from 'node:path';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

const here = (path: string) => resolve(import.meta.dirname, path);

// ライブラリは src/、サンプルサイトは demo/(Svelte 版と、フレームワークなしの vanilla.html)
export default defineConfig(({ command }) => ({
	root: here('demo'),
	plugins: [
		svelte({
			// Svelte の警告 (a11y など) が出たらビルドを失敗にする (開発サーバーでは表示だけ)。
			// サンプルはライブラリを読むので、src/ の警告もここで拾う
			onwarn(warning, handler) {
				handler(warning);
				if (command === 'build') process.exitCode = 1;
			}
		})
	],
	resolve: {
		// サンプルからも利用者と同じパッケージ名で読み込む
		alias: [
			{ find: /^svelte-slider$/, replacement: here('src/index.ts') },
			{ find: /^svelte-slider\/svelte$/, replacement: here('src/svelte.svelte.ts') }
		]
	},
	// 相対パスにして GitHub Pages 等にそのまま置けるようにする
	base: './',
	// dist/ はライブラリ(svelte-package)の出力先なので、サンプルサイトは build/ へ
	build: {
		outDir: here('build'),
		emptyOutDir: true,
		rollupOptions: { input: [here('demo/index.html'), here('demo/vanilla.html')] }
	}
}));
