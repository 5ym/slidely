import { SliderCore, type SliderOptions } from './core.js';
/**
 * 既存の DOM にスライダーを付ける(付いていればそれを返す)。root の中から次の要素を探して属性と操作をつなぐ。
 *
 * - `[data-slidely-viewport]`(必須): スクロールするコンテナ。直下の要素がスライド
 * - `[data-slidely-prev]` / `[data-slidely-next]` / `[data-slidely-play]`: 各ボタン
 * - `[data-slidely-dots]`: 中にドットのボタンをページ数だけ作る
 */
export declare function createSlider(root: HTMLElement, options?: SliderOptions): SliderCore;
/**
 * `[data-slidely]` の要素すべてに createSlider を付け、新しく付けたものを返す。付けられない要素はエラーを出して飛ばす。
 * 設定は `data-slidely-autoplay="0"` / `data-slidely-rewind="false"` / `data-slidely-duration="300"` で渡す
 */
export declare function autoInit(scope?: ParentNode): SliderCore[];
