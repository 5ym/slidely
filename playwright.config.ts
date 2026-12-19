import { defineConfig } from '@playwright/test';

// 他のアプリの既定のポートとぶつかりにくい番号
const port = Number(process.env.TEST_PORT ?? 4317);

// ビルド済みのサンプルサイト (build/) をそのまま配る
const serve = `Bun.serve({ hostname: '127.0.0.1', port: ${port}, fetch: (r) => new Response(Bun.file('build' + new URL(r.url).pathname.replace(/\\/$/, '/index.html'))) })`;

export default defineConfig({
	testDir: 'tests',
	// tests/unit/ は bun test で動かす
	testMatch: '*.spec.ts',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [['github'], ['list']] : 'list',
	use: {
		baseURL: `http://127.0.0.1:${port}/`,
		browserName: 'chromium',
		trace: 'retain-on-failure'
	},
	webServer: {
		command: `bun run build && exec bun -e "${serve}"`,
		url: `http://127.0.0.1:${port}/`,
		reuseExistingServer: !process.env.CI
	}
});
