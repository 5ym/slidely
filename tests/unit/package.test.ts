// 配るファイルの確かめ: package.json の exports が dist の実物を指し、公開している名前がそろうこと。
// 名前 ('slidely') で読むと tsconfig の paths で src に向くので、exports の行き先を直接読む。
import { beforeAll, expect, test } from 'bun:test';
import { fileURLToPath } from 'node:url';
import pkg from '../../package.json';

const names = ['BASE_CSS', 'SliderCore', 'autoInit', 'createSlider', 'setAttrs'];
const root = new URL('../../', import.meta.url);
const at = (p: string) => new URL(p, root);

beforeAll(async () => {
	const p = Bun.spawn(['bun', 'scripts/bundle.ts'], { cwd: fileURLToPath(root) });
	expect(await p.exited).toBe(0);
}, 60_000);

test.each(Object.entries(pkg.exports))('exports %s', async (_, target) => {
	for (const t of typeof target === 'string' ? [target] : Object.values(target)) {
		expect(pkg.files.some((f) => t.startsWith(`./${f}/`))).toBe(true);
		expect(await Bun.file(at(t)).exists()).toBe(true);
	}
	if (typeof target === 'string') return;
	expect(Object.keys(await import(at(target.default).href)).sort()).toEqual(names);
	const dts = await Bun.file(at(target.types)).text();
	for (const n of names) {
		expect(dts).toMatch(new RegExp(`export\\s+(declare\\s+)?(const|class|function|type|interface)\\s+${n}\\b|export\\s*\\{[^}]*\\b${n}\\b`));
	}
});
