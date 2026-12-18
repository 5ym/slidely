// ビルドせずに置ける単一ファイル (dist/slidely.js・.d.ts・.css) を出す。ASP.NET の wwwroot などへコピーして使う
import { BASE_CSS } from '../src/core.js';

const result = await Bun.build({
	entrypoints: ['src/index.ts'],
	outdir: 'dist',
	naming: 'slidely.js',
	format: 'esm',
	minify: true
});
if (!result.success) {
	console.error(...result.logs);
	process.exit(1);
}
await Bun.write('dist/slidely.d.ts', "export * from './index.js';\n");
// JS が読み込まれる前から scroll-snap で動かすための基本の CSS (JS も同じものを自動で読み込む)
await Bun.write('dist/slidely.css', BASE_CSS.trimStart());
