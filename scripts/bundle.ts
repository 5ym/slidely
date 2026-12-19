// ライブラリを 1 ファイル (dist/slidely.js・.d.ts・.css) にする。ASP.NET の wwwroot などへコピーしてもそのまま使える
import { BASE_CSS } from '../src/core.js';

const result = await Bun.build({
	entrypoints: ['src/index.ts'],
	outdir: 'dist',
	naming: 'slidely.js',
	minify: true,
	// 型の検査もする。.d.ts は src/ のファイルごと (入口は slidely.d.ts)
	dts: true
});
if (!result.success) {
	console.error(...result.logs);
	process.exit(1);
}
// JS が読み込まれる前から scroll-snap で動かすための基本の CSS (JS も同じものを自動で読み込む)
await Bun.write('dist/slidely.css', BASE_CSS.trimStart());
