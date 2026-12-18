// 位置と速度の計算。DOM に触れない純粋な関数なので単体テストできる
/** これ以上の速度 (px/ms) で離したらフリックとみなす */
export const FLICK_VELOCITY = 0.3;
const MIN_FLICK_DURATION = 80;
const MAX_FLICK_DURATION = 350;
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
/** 等減速(初速 = 2 * 距離 / 時間)。cubic より終盤のもたつきが少ない */
export const easeOutQuad = (t) => 1 - (1 - t) ** 2;
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
/** 端を越えて引っ張ったときの抵抗(iOS のラバーバンド相当) */
export const rubberBand = (overshoot, size) => (1 - 1 / ((overshoot * 0.55) / size + 1)) * size;
/** pos に一番近いスナップ位置の番号 */
export const nearest = (snaps, pos) => snaps.reduce((best, s, i) => (Math.abs(s - pos) < Math.abs(snaps[best] - pos) ? i : best), 0);
/** 各スライドの左端をスナップ位置にする。末尾で表示しきれない分は max にまとめる */
export function snapPoints(lefts, max) {
    const snaps = [];
    for (const left of lefts) {
        const pos = Math.min(left, max);
        if (snaps.length === 0 || pos - snaps[snaps.length - 1] > 1)
            snaps.push(pos);
    }
    return snaps;
}
/**
 * 指を離したときの行き先と移動時間。
 * velocity: px/ms (右向き正)、pos: 今の位置、from: 掴んだ時点の移動先、duration: ゆっくり離したときの上限
 */
export function release(velocity, pos, snaps, from, duration) {
    const speed = Math.abs(velocity);
    const flick = speed > FLICK_VELOCITY;
    let target = nearest(snaps, pos);
    if (flick) {
        // フリック: 指の向きの次のスナップ位置へ
        const forward = velocity < 0;
        let i = forward ? snaps.findIndex((s) => s > pos + 1) : snaps.findLastIndex((s) => s < pos - 1);
        // 同じ向きへ移動中に再度フリックしたら、移動先のさらに次へ(連続フリック)
        if (forward && snaps[from] > pos + 1)
            i = Math.min(from + 1, snaps.length - 1);
        if (!forward && snaps[from] < pos - 1)
            i = Math.max(from - 1, 0);
        if (i !== -1)
            target = i;
    }
    const distance = Math.abs((snaps[target] ?? 0) - pos);
    // 初速 (2 * 距離 / 時間) が離した瞬間の指の速度と揃うように時間を決める
    return {
        target,
        duration: flick
            ? clamp((2 * distance) / speed, MIN_FLICK_DURATION, MAX_FLICK_DURATION)
            : clamp(distance * 1.2, MIN_FLICK_DURATION, duration)
    };
}
