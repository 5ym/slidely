export interface SliderOptions {
    /** 自動スライドの間隔 (ms)。0 で無効。既定 4000 */
    autoplay?: number;
    /** 端で next / prev したとき反対側の端へ戻るか。既定 true */
    rewind?: boolean;
    /** ボタン・ドット・自動スライドのアニメーション時間 (ms)。既定 400 */
    duration?: number;
}
/** 要素に付ける属性。false と undefined は外す */
export type Attrs = Record<string, string | number | boolean | undefined>;
/**
 * スライダーの土台。ホイール・トラックパッド・キー操作・CSS の ::scroll-button などは
 * ブラウザのスクロールと scroll-snap に任せる。詳細度 0 なので利用側の CSS で上書きできる
 */
export declare const BASE_CSS = "\n:where([data-slidely-viewport]) {\n\tdisplay: flex;\n\tposition: relative;\n\toverflow-x: auto;\n\toverscroll-behavior-x: contain;\n\tscroll-snap-type: x mandatory;\n\tscrollbar-width: none;\n}\n:where([data-slidely-viewport])::-webkit-scrollbar {\n\tdisplay: none;\n}\n:where([data-slidely-slide]) {\n\tflex-shrink: 0;\n\tscroll-snap-align: start;\n\tscroll-snap-stop: always;\n}\n";
/** attrs を要素に書く。false と undefined は外す */
export declare function setAttrs(el: Element, attrs: Attrs): void;
/**
 * フレームワークに依存しないスライダーの本体。状態と操作、要素に付ける属性を持つ。
 * 要素は connectRoot / connectViewport でつなぎ、状態の変化は subscribe で受け取る。
 * ふつうは createSlider / autoInit から使う
 */
export declare class SliderCore {
    #private;
    /** 現在(ボタン等で移動中なら移動先)のスライド番号 */
    get index(): number;
    /** スナップ位置の数(= ページ数)。スライド幅の合計が足りない分は末尾がまとめられる */
    get count(): number;
    /** ユーザーがドラッグ中か(タッチ・ペン・マウス) */
    get dragging(): boolean;
    /** 以下の設定は実行中にも変更できる。意味は SliderOptions を参照 */
    get autoplay(): number;
    set autoplay(v: number);
    get rewind(): boolean;
    set rewind(v: boolean);
    get duration(): number;
    set duration(v: number);
    /** 自動スライドを手動で止めているか(再生/停止ボタン用) */
    get paused(): boolean;
    set paused(v: boolean);
    constructor(options?: SliderOptions);
    get canPrev(): boolean;
    get canNext(): boolean;
    /** 自動スライドが実際に動いている状態か */
    get playing(): boolean;
    /** 状態が変わるたびに呼ばれる。戻り値で解除する */
    subscribe(fn: () => void): () => undefined;
    /** connect したものと subscribe をすべて外す */
    destroy(): void;
    /** destroy で一緒に呼ぶ後始末を足す。戻り値を呼ぶと今すぐ後始末する */
    track(cleanup: () => void): () => void;
    next(duration?: number): void;
    prev(duration?: number): void;
    goTo(index: number, duration?: number): void;
    rootAttrs(): Attrs;
    viewportAttrs(): Attrs;
    slideAttrs(i: number): Attrs;
    prevAttrs(): Attrs;
    nextAttrs(): Attrs;
    dotAttrs(i: number): Attrs;
    /** 再生/停止ボタン用 */
    playAttrs(): Attrs;
    /** カルーセル全体。ホバー・フォーカス・タブ非表示の間は自動スライドを止める */
    connectRoot(root: HTMLElement): () => void;
    /** スクロールするコンテナ。スライドを直接並べる */
    connectViewport(node: HTMLElement): () => void;
}
