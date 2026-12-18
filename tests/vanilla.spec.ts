import { expect, test } from '@playwright/test';
import { carousel } from './helpers';

declare const slidely: typeof import('../src/index');

test.beforeEach(async ({ page }) => {
	await page.goto('./vanilla.html');
});

test('autoInit は付けられない要素を飛ばして残りに付け、2 回目は新しい要素だけ', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	const result = await page.evaluate(() => {
		document.body.insertAdjacentHTML(
			'beforeend',
			`<div data-slidely id="broken"></div>
			<div data-slidely data-slidely-duration="abc" id="extra"><div data-slidely-viewport id="mine"><div>1</div><div>2</div></div><button data-slidely-next></button></div>`
		);
		const added = slidely.autoInit();
		const extra = document.querySelector<HTMLElement>('#extra')!;
		return {
			added: added.length,
			again: slidely.autoInit().length,
			same: slidely.createSlider(extra) === added[0],
			duration: added[0].duration,
			controls: extra.querySelector('[data-slidely-next]')!.getAttribute('aria-controls')
		};
	});
	expect(result).toEqual({ added: 1, again: 0, same: true, duration: 400, controls: 'mine' });
	expect(errors.join()).toContain('data-slidely-viewport');
});

test('destroy するとボタンでは動かなくなる', async ({ page }) => {
	const c = carousel(page);
	// 付いているものを返すので、vanilla.ts で付けた基本カルーセルが外れる
	await page.evaluate(() => slidely.createSlider(document.querySelector<HTMLElement>('#hero')!).destroy());
	await c.root.locator('[data-slidely-next]').click();
	await page.waitForTimeout(600);
	expect(await c.scroll()).toBe(0);
});
