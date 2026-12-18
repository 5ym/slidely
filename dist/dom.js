import { setAttrs, SliderCore } from './core.js';
const instances = new WeakMap();
/**
 * 既存の DOM にスライダーを付ける(付いていればそれを返す)。root の中から次の要素を探して属性と操作をつなぐ。
 *
 * - `[data-slidely-viewport]`(必須): スクロールするコンテナ。直下の要素がスライド
 * - `[data-slidely-prev]` / `[data-slidely-next]` / `[data-slidely-play]`: 各ボタン
 * - `[data-slidely-dots]`: 中にドットのボタンをページ数だけ作る
 */
export function createSlider(root, options) {
    const existing = instances.get(root);
    if (existing)
        return existing;
    const viewport = root.querySelector('[data-slidely-viewport]');
    if (!viewport)
        throw new Error('[data-slidely-viewport] が見つかりません');
    const slider = new SliderCore(options);
    const find = (name) => root.querySelector(`[data-slidely-${name}]`);
    const prev = find('prev');
    const next = find('next');
    const play = find('play');
    const dots = find('dots');
    const onClick = (e) => {
        const button = e.target.closest('button');
        if (!button)
            return;
        if (button === prev)
            slider.prev();
        else if (button === next)
            slider.next();
        else if (button === play)
            slider.paused = !slider.paused;
        else if (dots && button.parentElement === dots)
            slider.goTo([...dots.children].indexOf(button));
    };
    const render = () => {
        setAttrs(root, slider.rootAttrs());
        setAttrs(viewport, slider.viewportAttrs());
        [...viewport.children].forEach((el, i) => setAttrs(el, slider.slideAttrs(i)));
        if (prev)
            setAttrs(prev, slider.prevAttrs());
        if (next)
            setAttrs(next, slider.nextAttrs());
        if (play)
            setAttrs(play, slider.playAttrs());
        if (dots) {
            while (dots.children.length > slider.count)
                dots.lastElementChild.remove();
            while (dots.children.length < slider.count)
                dots.append(document.createElement('button'));
            [...dots.children].forEach((el, i) => setAttrs(el, slider.dotAttrs(i)));
        }
    };
    instances.set(root, slider);
    root.addEventListener('click', onClick);
    slider.track(() => {
        root.removeEventListener('click', onClick);
        instances.delete(root);
    });
    // 利用側の id を viewport から読むので、属性を書く前につなぐ
    slider.connectViewport(viewport);
    slider.connectRoot(root);
    slider.subscribe(render);
    render();
    return slider;
}
/** 数として読めない値は無視する */
const num = (v) => (v && Number.isFinite(Number(v)) ? Number(v) : undefined);
/**
 * `[data-slidely]` の要素すべてに createSlider を付け、新しく付けたものを返す。付けられない要素はエラーを出して飛ばす。
 * 設定は `data-slidely-autoplay="0"` / `data-slidely-rewind="false"` / `data-slidely-duration="300"` で渡す
 */
export function autoInit(scope = document) {
    const sliders = [];
    for (const root of scope.querySelectorAll('[data-slidely]')) {
        if (instances.has(root))
            continue;
        const { slidelyAutoplay, slidelyRewind, slidelyDuration } = root.dataset;
        try {
            sliders.push(createSlider(root, {
                autoplay: num(slidelyAutoplay),
                rewind: slidelyRewind ? slidelyRewind !== 'false' : undefined,
                duration: num(slidelyDuration)
            }));
        }
        catch (error) {
            console.error(error, root);
        }
    }
    return sliders;
}
