// ビルド済みのサンプルサイト (build/) を配る (Playwright 用)
const port = Number(process.env.TEST_PORT ?? 4317);

Bun.serve({
	hostname: '127.0.0.1',
	port,
	async fetch(req) {
		const file = Bun.file(`build${new URL(req.url).pathname.replace(/\/$/, '/index.html')}`);
		return (await file.exists()) ? new Response(file) : new Response('Not Found', { status: 404 });
	}
});
