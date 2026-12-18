/** これ以上の速度 (px/ms) で離したらフリックとみなす */
export declare const FLICK_VELOCITY = 0.3;
export declare const clamp: (v: number, min: number, max: number) => number;
/** 等減速(初速 = 2 * 距離 / 時間)。cubic より終盤のもたつきが少ない */
export declare const easeOutQuad: (t: number) => number;
export declare const easeInOutCubic: (t: number) => number;
/** 端を越えて引っ張ったときの抵抗(iOS のラバーバンド相当) */
export declare const rubberBand: (overshoot: number, size: number) => number;
/** pos に一番近いスナップ位置の番号 */
export declare const nearest: (snaps: number[], pos: number) => number;
/** 各スライドの左端をスナップ位置にする。末尾で表示しきれない分は max にまとめる */
export declare function snapPoints(lefts: Iterable<number>, max: number): number[];
/**
 * 指を離したときの行き先と移動時間。
 * velocity: px/ms (右向き正)、pos: 今の位置、from: 掴んだ時点の移動先、duration: ゆっくり離したときの上限
 */
export declare function release(velocity: number, pos: number, snaps: number[], from: number, duration: number): {
    target: number;
    duration: number;
};
