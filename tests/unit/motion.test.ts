import { describe, expect, test } from 'bun:test';
import { nearest, release, rubberBand, snapPoints } from '../../src/motion';

const snaps = [0, 400, 800, 1200];

test('末尾で表示しきれないスライドは max のスナップ位置にまとめる', () => {
	expect(snapPoints([0, 300, 600, 900, 1200], 700)).toEqual([0, 300, 600, 700]);
});

test('一番近いスナップ位置', () => {
	expect(nearest(snaps, 590)).toBe(1);
	expect(nearest(snaps, 610)).toBe(2);
});

test('端の外の抵抗は引っ張った量より小さく、幅を超えない', () => {
	expect(rubberBand(200, 400)).toBeLessThan(200);
	expect(rubberBand(1e6, 400)).toBeLessThan(400);
});

describe('離したときの行き先と時間', () => {
	test('ゆっくり離すと近い方へ戻る', () => {
		expect(release(0, 150, snaps, 0, 400).target).toBe(0);
		expect(release(0, 250, snaps, 0, 400).target).toBe(1);
	});

	test('フリックは少ししか動かしていなくても指の向きの次へ', () => {
		expect(release(-1, 50, snaps, 0, 400).target).toBe(1);
		expect(release(1, 350, snaps, 1, 400).target).toBe(0);
	});

	test('移動中に同じ向きへフリックすると移動先のさらに次へ', () => {
		expect(release(-1, 200, snaps, 1, 400).target).toBe(2);
		// 末尾を越えない
		expect(release(-1, 1100, snaps, 3, 400).target).toBe(3);
	});

	test('強く弾くほど早く着く(初速 = 指の速さ)。80〜350ms に収める', () => {
		const slow = release(-0.5, 100, snaps, 0, 400).duration;
		const fast = release(-3, 100, snaps, 0, 400).duration;
		expect(fast).toBeLessThan(slow);
		expect(slow).toBe(350);
		expect(release(-50, 100, snaps, 0, 400).duration).toBe(80);
		// 2 * 300px / 3px/ms = 200ms
		expect(fast).toBe(200);
	});
});
