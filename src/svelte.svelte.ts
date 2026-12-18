import { createAttachmentKey, type Attachment } from 'svelte/attachments';
import { createSubscriber } from 'svelte/reactivity';
import { SliderCore, type Attrs, type SliderOptions } from './core.js';

export type { SliderOptions };

/** Svelte は false も文字列として書くので、外したい値は undefined にする */
const props = (attrs: Attrs) =>
	Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, v === false ? undefined : v]));

/**
 * SliderCore を Svelte 5 で使うための薄い包み。状態はリアクティブに読め、要素へ spread する props を返す。
 *
 * ```svelte
 * <section {...slider.root} aria-label="お知らせ">
 *   <div {...slider.viewport}>
 *     {#each items as item, i}<div {...slider.slide(i)}>…</div>{/each}
 *   </div>
 *   <button {...slider.prevButton}>前へ</button>
 *   <button {...slider.nextButton}>次へ</button>
 *   {#each { length: slider.count } as _, i}<button {...slider.dot(i)}></button>{/each}
 * </section>
 * ```
 */
export class Slider {
	/** フレームワークに依存しない本体 */
	readonly core: SliderCore;
	#subscribe: () => void;
	#rootKey = createAttachmentKey();
	#viewportKey = createAttachmentKey();

	constructor(options: SliderOptions = {}) {
		this.core = new SliderCore(options);
		this.#subscribe = createSubscriber((update) => this.core.subscribe(update));
	}

	#read<T>(get: () => T) {
		this.#subscribe();
		return get();
	}

	get index() {
		return this.#read(() => this.core.index);
	}
	get count() {
		return this.#read(() => this.core.count);
	}
	get dragging() {
		return this.#read(() => this.core.dragging);
	}
	get playing() {
		return this.#read(() => this.core.playing);
	}
	get canPrev() {
		return this.#read(() => this.core.canPrev);
	}
	get canNext() {
		return this.#read(() => this.core.canNext);
	}
	get autoplay() {
		return this.#read(() => this.core.autoplay);
	}
	set autoplay(v) {
		this.core.autoplay = v;
	}
	get rewind() {
		return this.#read(() => this.core.rewind);
	}
	set rewind(v) {
		this.core.rewind = v;
	}
	get duration() {
		return this.#read(() => this.core.duration);
	}
	set duration(v) {
		this.core.duration = v;
	}
	get paused() {
		return this.#read(() => this.core.paused);
	}
	set paused(v) {
		this.core.paused = v;
	}

	next(duration?: number) {
		this.core.next(duration);
	}
	prev(duration?: number) {
		this.core.prev(duration);
	}
	goTo(index: number, duration?: number) {
		this.core.goTo(index, duration);
	}

	// ------------------------------------------------------------------
	// 要素に spread する props
	// ------------------------------------------------------------------

	get root() {
		return { ...props(this.core.rootAttrs()), [this.#rootKey]: this.#attachRoot };
	}

	get viewport() {
		return this.#read(() => ({ ...props(this.core.viewportAttrs()), [this.#viewportKey]: this.#attachViewport }));
	}

	slide(i: number) {
		return this.#read(() => props(this.core.slideAttrs(i)));
	}

	get prevButton() {
		return this.#read(() => ({ ...props(this.core.prevAttrs()), onclick: () => this.prev() }));
	}

	get nextButton() {
		return this.#read(() => ({ ...props(this.core.nextAttrs()), onclick: () => this.next() }));
	}

	dot(i: number) {
		return this.#read(() => ({ ...props(this.core.dotAttrs(i)), onclick: () => this.goTo(i) }));
	}

	/** 再生/停止ボタン用 */
	get playButton() {
		return this.#read(() => ({ ...props(this.core.playAttrs()), onclick: () => (this.paused = !this.paused) }));
	}

	#attachRoot: Attachment<HTMLElement> = (node) => this.core.connectRoot(node);
	#attachViewport: Attachment<HTMLElement> = (node) => this.core.connectViewport(node);
}
