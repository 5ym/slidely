import { setAttrs, SliderCore, type SliderOptions } from './core.js';

/**
 * 既存の DOM にスライダーを付ける。root の中から次の要素を探して属性と操作をつなぐ。
 *
 * - `[data-slidely-viewport]`(必須): スクロールするコンテナ。直下の要素がスライド
 * - `[data-slidely-prev]` / `[data-slidely-next]` / `[data-slidely-play]`: 各ボタン
 * - `[data-slidely-dots]`: 中にドットのボタンをページ数だけ作る
 */
export function createSlider(root: HTMLElement, options?: SliderOptions) {
	const viewport = root.querySelector<HTMLElement>('[data-slidely-viewport]');
	if (!viewport) throw new Error('[data-slidely-viewport] が見つかりません');
	const slider = new SliderCore(options);
	const find = (name: string) => root.querySelector<HTMLElement>(`[data-slidely-${name}]`);
	const prev = find('prev');
	const next = find('next');
	const play = find('play');
	const dots = find('dots');

	const onClick = (e: Event) => {
		const button = (e.target as Element).closest('button');
		if (!button) return;
		if (button === prev) slider.prev();
		else if (button === next) slider.next();
		else if (button === play) slider.paused = !slider.paused;
		else if (dots && button.parentElement === dots) slider.goTo([...dots.children].indexOf(button));
	};

	const render = () => {
		setAttrs(root, slider.rootAttrs());
		setAttrs(viewport, slider.viewportAttrs());
		[...viewport.children].forEach((el, i) => setAttrs(el, slider.slideAttrs(i)));
		if (prev) setAttrs(prev, slider.prevAttrs());
		if (next) setAttrs(next, slider.nextAttrs());
		if (play) setAttrs(play, slider.playAttrs());
		if (dots) {
			while (dots.children.length > slider.count) dots.lastElementChild!.remove();
			while (dots.children.length < slider.count) dots.append(document.createElement('button'));
			[...dots.children].forEach((el, i) => setAttrs(el, slider.dotAttrs(i)));
		}
	};

	root.addEventListener('click', onClick);
	slider.track(() => root.removeEventListener('click', onClick));
	slider.subscribe(render);
	slider.connectRoot(root);
	slider.connectViewport(viewport);
	render();
	return slider;
}

const started = new WeakSet<Element>();

/**
 * `[data-slidely]` の要素すべてに createSlider を付ける(2 回目以降は新しい要素だけ)。
 * 設定は `data-slidely-autoplay="0"` / `data-slidely-rewind="false"` / `data-slidely-duration="300"` で渡す
 */
export function autoInit(scope: ParentNode = document) {
	const sliders: SliderCore[] = [];
	for (const root of scope.querySelectorAll<HTMLElement>('[data-slidely]')) {
		if (started.has(root)) continue;
		started.add(root);
		const { slidelyAutoplay: autoplay, slidelyRewind: rewind, slidelyDuration: duration } = root.dataset;
		sliders.push(
			createSlider(root, {
				autoplay: autoplay ? Number(autoplay) : undefined,
				rewind: rewind ? rewind !== 'false' : undefined,
				duration: duration ? Number(duration) : undefined
			})
		);
	}
	return sliders;
}
