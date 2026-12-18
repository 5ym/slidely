import { clamp, easeInOutCubic, easeOutQuad, nearest, release, rubberBand, snapPoints } from './motion.js';
/** ドラッグ開始とみなす移動量 (px)。これ未満はタップ扱い */
const DRAG_THRESHOLD = 6;
/**
 * 離す直前のこの時間 (ms) の動きから速度を求める。
 * フリックは離す直前に加速するので、長く取ると平均に引っ張られて遅く見積もってしまう
 */
const VELOCITY_WINDOW = 40;
/** scrollend が来ない環境向けに、最後の scroll からこの時間 (ms) でスクロール終了とみなす */
const SCROLL_IDLE = 150;
/**
 * スライダーの土台。ホイール・トラックパッド・キー操作・CSS の ::scroll-button などは
 * ブラウザのスクロールと scroll-snap に任せる。詳細度 0 なので利用側の CSS で上書きできる
 */
export const BASE_CSS = `
:where([data-slidely-viewport]) {
	display: flex;
	position: relative;
	overflow-x: auto;
	overscroll-behavior-x: contain;
	scroll-snap-type: x mandatory;
	scrollbar-width: none;
}
:where([data-slidely-viewport])::-webkit-scrollbar {
	display: none;
}
:where([data-slidely-slide]) {
	flex-shrink: 0;
	scroll-snap-align: start;
	scroll-snap-stop: always;
}
`;
/** ドラッグ中と JS で動かしている間は、スナップを外して scrollLeft を直接動かす */
const FREE_SCROLL = { 'scroll-snap-type': 'none', 'scroll-behavior': 'auto', 'user-select': 'none' };
let sheet;
/** BASE_CSS を文書に一度だけ追加する */
function adoptBaseStyles() {
    if (sheet)
        return;
    sheet = new CSSStyleSheet();
    sheet.replaceSync(BASE_CSS);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
}
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function on(target, type, fn, options) {
    target.addEventListener(type, fn, options);
    return () => target.removeEventListener(type, fn, options);
}
/** attrs を要素に書く。false と undefined は外す */
export function setAttrs(el, attrs) {
    for (const [name, value] of Object.entries(attrs)) {
        if (value === false || value === undefined)
            el.removeAttribute(name);
        else
            el.setAttribute(name, value === true ? '' : String(value));
    }
}
let uid = 0;
/**
 * フレームワークに依存しないスライダーの本体。状態と操作、要素に付ける属性を持つ。
 * 要素は connectRoot / connectViewport でつなぎ、状態の変化は subscribe で受け取る。
 * ふつうは createSlider / autoInit から使う
 */
export class SliderCore {
    /** 現在(ボタン等で移動中なら移動先)のスライド番号 */
    get index() {
        return this.#index;
    }
    /** スナップ位置の数(= ページ数)。スライド幅の合計が足りない分は末尾がまとめられる */
    get count() {
        return this.#count;
    }
    /** ユーザーがドラッグ中か(タッチ・ペン・マウス) */
    get dragging() {
        return this.#dragging;
    }
    /** 以下の設定は実行中にも変更できる。意味は SliderOptions を参照 */
    get autoplay() {
        return this.#autoplay;
    }
    set autoplay(v) {
        this.#autoplay = v;
        this.#emit();
    }
    get rewind() {
        return this.#rewind;
    }
    set rewind(v) {
        this.#rewind = v;
        this.#emit();
    }
    get duration() {
        return this.#duration;
    }
    set duration(v) {
        this.#duration = v;
        this.#emit();
    }
    /** 自動スライドを手動で止めているか(再生/停止ボタン用) */
    get paused() {
        return this.#paused;
    }
    set paused(v) {
        this.#paused = v;
        this.#emit();
    }
    #index = 0;
    #count = 0;
    #dragging = false;
    #autoplay;
    #rewind;
    #duration;
    #paused = false;
    #listeners = new Set();
    #cleanups = new Set();
    #viewportId = `slidely-${++uid}-viewport`;
    #viewport;
    #snaps = [];
    #max = 0;
    /** 端を越えて引っ張っている量 (px)。スライドの translate で見せる */
    #overshoot = 0;
    /** JS で動かしている間は 0 以外。その間は途中の位置で index を書き換えない */
    #raf = 0;
    #idleTimer;
    #autoplayTimer;
    /** 自動スライドのタイマーを掛けたときの条件。変わったら掛け直す */
    #autoplayKey = '';
    /** 自動スライドは root をつないでいる間だけ動かす */
    #rootConnected = false;
    /** スクロール中か(ドラッグ・ホイール・ボタンによる移動を問わない) */
    #scrolling = false;
    #hovered = false;
    #focused = false;
    #hidden = false;
    #gesture;
    #suppressClick = false;
    constructor(options = {}) {
        this.#autoplay = options.autoplay ?? 4000;
        this.#rewind = options.rewind ?? true;
        this.#duration = options.duration ?? 400;
    }
    get canPrev() {
        return this.count > 1 && (this.rewind || this.index > 0);
    }
    get canNext() {
        return this.count > 1 && (this.rewind || this.index < this.count - 1);
    }
    /** 自動スライドが実際に動いている状態か */
    get playing() {
        return (this.autoplay > 0 &&
            this.count > 1 &&
            !this.paused &&
            !this.dragging &&
            !this.#scrolling &&
            !this.#hovered &&
            !this.#focused &&
            !this.#hidden);
    }
    /** 状態が変わるたびに呼ばれる。戻り値で解除する */
    subscribe(fn) {
        this.#listeners.add(fn);
        return () => void this.#listeners.delete(fn);
    }
    /** connect したものと subscribe をすべて外す */
    destroy() {
        for (const cleanup of this.#cleanups)
            cleanup();
        this.#listeners.clear();
    }
    /** destroy で一緒に呼ぶ後始末を足す。戻り値を呼ぶと今すぐ後始末する */
    track(cleanup) {
        const once = () => {
            if (this.#cleanups.delete(once))
                cleanup();
        };
        this.#cleanups.add(once);
        return once;
    }
    // ------------------------------------------------------------------
    // 操作
    // ------------------------------------------------------------------
    next(duration = this.duration) {
        if (this.index < this.count - 1)
            this.goTo(this.index + 1, duration);
        else if (this.rewind)
            this.goTo(0, duration);
    }
    prev(duration = this.duration) {
        if (this.index > 0)
            this.goTo(this.index - 1, duration);
        else if (this.rewind)
            this.goTo(this.count - 1, duration);
    }
    goTo(index, duration = this.duration) {
        if (this.dragging || this.count === 0)
            return;
        this.#set({ index: clamp(index, 0, this.count - 1) });
        this.#animateTo(this.#snaps[this.index], reducedMotion() ? 0 : duration, easeInOutCubic);
    }
    // ------------------------------------------------------------------
    // 要素に付ける属性
    // ------------------------------------------------------------------
    rootAttrs() {
        return { role: 'region', 'aria-roledescription': 'carousel' };
    }
    viewportAttrs() {
        return {
            id: this.#viewportId,
            // 矢印キーでのスクロールはブラウザに任せる
            tabindex: 0,
            'aria-live': this.playing ? 'off' : 'polite',
            'data-slidely-viewport': true,
            'data-dragging': this.dragging
        };
    }
    slideAttrs(i) {
        return {
            role: 'group',
            'aria-roledescription': 'slide',
            'aria-label': `${i + 1} / ${this.count}`,
            'data-slidely-slide': true,
            'data-active': i === this.index
        };
    }
    prevAttrs() {
        return { ...this.#button('前へ'), disabled: !this.canPrev };
    }
    nextAttrs() {
        return { ...this.#button('次へ'), disabled: !this.canNext };
    }
    dotAttrs(i) {
        const current = i === this.index;
        return {
            ...this.#button(`スライド ${i + 1}`),
            'aria-current': current ? 'true' : undefined,
            'data-active': current
        };
    }
    /** 再生/停止ボタン用 */
    playAttrs() {
        return {
            type: 'button',
            'aria-label': this.paused ? '自動スライドを再開' : '自動スライドを停止',
            'aria-pressed': String(!this.paused)
        };
    }
    #button(label) {
        return { type: 'button', 'aria-label': label, 'aria-controls': this.#viewportId };
    }
    // ------------------------------------------------------------------
    // 要素とつなぐ
    // ------------------------------------------------------------------
    /** カルーセル全体。ホバー・フォーカス・タブ非表示の間は自動スライドを止める */
    connectRoot(root) {
        this.#rootConnected = true;
        if (!this.#set({ hidden: document.hidden }))
            this.#emit();
        const offs = [
            on(root, 'pointerenter', this.#onHover),
            on(root, 'pointerleave', this.#onHover),
            on(root, 'focusin', this.#onFocusIn),
            on(root, 'focusout', this.#onFocusOut),
            on(document, 'visibilitychange', () => this.#set({ hidden: document.hidden }))
        ];
        return this.track(() => {
            for (const off of offs)
                off();
            this.#rootConnected = false;
            this.#emit();
        });
    }
    /** スクロールするコンテナ。スライドを直接並べる */
    connectViewport(node) {
        adoptBaseStyles();
        this.#viewport = node;
        // 利用側が付けた id があればそれを使う(aria-controls もそろえる)
        if (node.id)
            this.#viewportId = node.id;
        // 横方向の指の動きは JS で受け取り、ネイティブアプリのページングのように送る。
        // 縦スクロールとピンチズームはブラウザに任せる(JS が動く前はネイティブのスワイプで動く)
        node.style.touchAction = 'pan-y pinch-zoom';
        const offs = [
            on(node, 'pointerdown', this.#onPointerDown),
            on(node, 'pointermove', this.#onPointerMove),
            on(node, 'pointerup', this.#onPointerUp),
            on(node, 'pointercancel', this.#onPointerCancel),
            on(node, 'lostpointercapture', this.#onLostCapture),
            on(node, 'click', this.#onClickCapture, { capture: true }),
            on(node, 'dragstart', (e) => e.preventDefault()),
            on(node, 'scroll', this.#onScroll, { passive: true }),
            on(node, 'scrollend', this.#onScrollEnd),
            on(node, 'wheel', this.#onWheel, { passive: true }),
            on(node, 'keydown', this.#onKeydown)
        ];
        const resize = new ResizeObserver(() => this.#measure());
        const observeChildren = () => {
            resize.disconnect();
            resize.observe(node);
            for (const child of node.children)
                resize.observe(child);
        };
        const mutation = new MutationObserver(() => {
            observeChildren();
            // スライドの増減は count が変わらなくても知らせる(属性を付け直せるように)
            if (!this.#measure())
                this.#emit();
        });
        mutation.observe(node, { childList: true });
        observeChildren();
        this.#measure();
        return this.track(() => {
            for (const off of offs)
                off();
            resize.disconnect();
            mutation.disconnect();
            clearTimeout(this.#idleTimer);
            this.#stop();
            node.style.removeProperty('touch-action');
            this.#viewport = undefined;
        });
    }
    // ------------------------------------------------------------------
    // 状態の更新と通知
    // ------------------------------------------------------------------
    #set(patch) {
        let changed = false;
        const update = (cur, next) => {
            if (next === undefined || next === cur)
                return cur;
            changed = true;
            return next;
        };
        this.#index = update(this.#index, patch.index);
        this.#count = update(this.#count, patch.count);
        this.#dragging = update(this.#dragging, patch.dragging);
        this.#scrolling = update(this.#scrolling, patch.scrolling);
        this.#hovered = update(this.#hovered, patch.hovered);
        this.#focused = update(this.#focused, patch.focused);
        this.#hidden = update(this.#hidden, patch.hidden);
        if (changed)
            this.#emit();
        return changed;
    }
    #emit() {
        // 自動スライド。index が変わる(=何か操作された)たびにタイマーを掛け直す
        const key = this.#rootConnected && this.playing ? `${this.index},${this.autoplay},${this.count}` : '';
        if (key !== this.#autoplayKey) {
            this.#autoplayKey = key;
            clearTimeout(this.#autoplayTimer);
            if (key)
                this.#autoplayTimer = setTimeout(() => this.next(), this.autoplay);
        }
        for (const fn of this.#listeners)
            fn();
    }
    // ------------------------------------------------------------------
    // 位置計算とスクロール
    // ------------------------------------------------------------------
    #measure() {
        const viewport = this.#viewport;
        if (!viewport)
            return false;
        this.#max = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
        const children = [...viewport.children];
        this.#snaps = snapPoints(children.map((el) => el.offsetLeft), this.#max);
        const count = this.#snaps.length;
        return this.#set({ count, index: Math.min(this.index, Math.max(0, count - 1)) });
    }
    /** 表示位置 (px)。端を越えて引っ張っている分も含む */
    #pos() {
        return (this.#viewport?.scrollLeft ?? 0) + this.#overshoot;
    }
    /** スクロール位置で表せない端の外側は、スライドの translate で見せる */
    #setPos(pos) {
        const viewport = this.#viewport;
        if (!viewport)
            return;
        const left = clamp(pos, 0, this.#max);
        viewport.scrollLeft = left;
        const overshoot = Math.abs(pos - left) < 0.5 ? 0 : pos - left;
        if (overshoot === this.#overshoot)
            return;
        this.#overshoot = overshoot;
        for (const el of viewport.children) {
            el.style.translate = overshoot ? `${-overshoot}px` : '';
        }
    }
    #setFree(free) {
        const style = this.#viewport?.style;
        for (const [name, value] of Object.entries(FREE_SCROLL)) {
            if (free)
                style?.setProperty(name, value);
            else
                style?.removeProperty(name);
        }
    }
    #stop() {
        cancelAnimationFrame(this.#raf);
        this.#raf = 0;
    }
    /** スナップを外したまま行き先まで JS で動かし、着いたら戻す */
    #animateTo(target = 0, duration, ease) {
        this.#stop();
        const from = this.#pos();
        const delta = target - from;
        if (Math.abs(delta) < 0.5)
            duration = 0;
        this.#set({ scrolling: true });
        this.#setFree(true);
        const start = performance.now();
        const step = (now = start) => {
            // rAF の時刻は start より少し前のことがあるので 0 未満も切る
            const t = duration > 0 ? clamp((now - start) / duration, 0, 1) : 1;
            this.#setPos(from + delta * ease(t));
            this.#raf = t < 1 ? requestAnimationFrame(step) : 0;
            if (t === 1)
                this.#onScrollEnd();
        };
        step();
    }
    #onScroll = () => {
        const viewport = this.#viewport;
        if (!viewport)
            return;
        this.#set({
            scrolling: true,
            index: !this.#raf && !this.#gesture ? nearest(this.#snaps, viewport.scrollLeft) : undefined
        });
        clearTimeout(this.#idleTimer);
        this.#idleTimer = setTimeout(this.#onScrollEnd, SCROLL_IDLE);
    };
    /**
     * スクロールが終わったときの後始末。スナップを戻し、index を位置に合わせる。
     * 指で触っている間と JS で動かしている間は、それぞれの終わりで呼ぶので無視する
     */
    #onScrollEnd = () => {
        const viewport = this.#viewport;
        if (!viewport || this.#gesture || this.#raf)
            return;
        clearTimeout(this.#idleTimer);
        this.#setFree(false);
        this.#set({ scrolling: false, index: nearest(this.#snaps, viewport.scrollLeft) });
    };
    /** ホイール・トラックパッドで触られたら JS のアニメーションをやめてブラウザに渡す */
    #onWheel = () => {
        if (!this.#raf)
            return;
        this.#stop();
        this.#setPos(this.#viewport?.scrollLeft ?? 0);
        this.#onScrollEnd();
    };
    // ------------------------------------------------------------------
    // ドラッグ(タッチ・ペン・マウス)
    // ------------------------------------------------------------------
    #onPointerDown = (e) => {
        if (!e.isPrimary || e.button !== 0 || this.count === 0)
            return;
        // アニメーション中に掴んだらその場で止める(連続フリック対応)
        const interrupted = this.#raf !== 0;
        this.#stop();
        this.#gesture = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            pos: this.#pos(),
            index: this.index,
            interrupted,
            samples: [{ x: e.clientX, t: e.timeStamp }]
        };
    };
    #onPointerMove = (e) => {
        const g = this.#gesture;
        const viewport = this.#viewport;
        if (!g || !viewport || e.pointerId !== g.id)
            return;
        const dx = e.clientX - g.x;
        const dy = e.clientY - g.y;
        if (!this.dragging) {
            if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD)
                return;
            // 縦方向の動きが勝ったらスライド操作ではない
            if (Math.abs(dy) > Math.abs(dx))
                return this.#endGesture(0);
            this.#set({ dragging: true });
            viewport.setPointerCapture(e.pointerId);
            this.#setFree(true);
            getSelection()?.removeAllRanges();
        }
        e.preventDefault();
        const width = viewport.clientWidth;
        let pos = g.pos - dx;
        if (pos < 0)
            pos = -rubberBand(-pos, width);
        else if (pos > this.#max)
            pos = this.#max + rubberBand(pos - this.#max, width);
        this.#setPos(pos);
        // ブラウザがフレーム単位にまとめた move も拾って速度の精度を上げる
        const events = e.getCoalescedEvents?.() ?? [];
        for (const ev of events.length ? events : [e])
            g.samples.push({ x: ev.clientX, t: ev.timeStamp });
        while (g.samples.length > 2 && e.timeStamp - g.samples[0].t > VELOCITY_WINDOW) {
            g.samples.shift();
        }
    };
    #onPointerUp = (e) => {
        const g = this.#gesture;
        if (!g || e.pointerId !== g.id)
            return;
        const first = g.samples[0];
        const last = g.samples[g.samples.length - 1];
        // 止めてから離した場合はフリックにしない
        const moving = last.t > first.t && e.timeStamp - last.t < 50;
        if (this.dragging)
            this.#suppressClick = true;
        this.#endGesture(moving ? (last.x - first.x) / (last.t - first.t) : 0);
    };
    #onPointerCancel = (e) => {
        if (this.#gesture?.id === e.pointerId)
            this.#endGesture(0);
    };
    // タッチでは子要素(リンク等)が暗黙にキャプチャしており、viewport へ移すと
    // 子要素の lostpointercapture がバブリングしてくるので viewport 自身のものだけ見る
    #onLostCapture = (e) => {
        if (e.target === e.currentTarget)
            this.#onPointerCancel(e);
    };
    #endGesture(velocity) {
        const g = this.#gesture;
        this.#gesture = undefined;
        if (!g)
            return;
        // 動かさずに離しただけ(タップ・クリック)なら送らない。
        // 触っている間に来たスクロール終了は無視しているので、ここで後始末だけする
        if (!this.dragging && !g.interrupted) {
            if (this.#scrolling)
                this.#onScrollEnd();
            return;
        }
        if (this.#viewport?.hasPointerCapture(g.id))
            this.#viewport.releasePointerCapture(g.id);
        // 掴んで止めただけの場合も含め、必ずスナップ位置へ送る
        const { target, duration } = release(velocity, this.#pos(), this.#snaps, g.index, this.duration);
        this.#set({ dragging: false, index: target });
        this.#animateTo(this.#snaps[target], duration, easeOutQuad);
        // ドラッグ後に click が来なかった場合に備えて解除
        setTimeout(() => (this.#suppressClick = false));
    }
    /** ドラッグ後のリンク遷移などを防ぐ */
    #onClickCapture = (e) => {
        if (!this.#suppressClick)
            return;
        this.#suppressClick = false;
        e.preventDefault();
        e.stopPropagation();
    };
    /** scroll-snap-stop: always だと Home・End も 1 枚ずつしか進まないので、そこだけ受け持つ */
    #onKeydown = (e) => {
        if (e.key !== 'Home' && e.key !== 'End')
            return;
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)
            return;
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
            return;
        e.preventDefault();
        this.goTo(e.key === 'Home' ? 0 : this.count - 1);
    };
    #onHover = (e) => {
        if (e.pointerType === 'mouse')
            this.#set({ hovered: e.type === 'pointerenter' });
    };
    // キーボード操作中だけ止める(クリック後のフォーカスで止まり続けないように)
    #onFocusIn = (e) => {
        this.#set({ focused: e.target instanceof Element && e.target.matches(':focus-visible') });
    };
    #onFocusOut = (e) => {
        const root = e.currentTarget;
        if (!root.contains(e.relatedTarget))
            this.#set({ focused: false });
    };
}
