import './app.css';
import { autoInit, createSlider } from 'svelte-slider';

// 基本: createSlider で付けて、subscribe で状態を表示に反映する
const hero = createSlider(document.querySelector('#hero')!, { autoplay: 4000 });
const toggle = document.querySelector<HTMLInputElement>('#autoplay')!;
const interval = document.querySelector<HTMLInputElement>('#interval')!;
const status = document.querySelector('#status')!;
const intervalLabel = document.querySelector('#interval-label')!;
const render = () => {
	toggle.checked = !hero.paused;
	status.textContent = hero.playing ? '(再生中)' : '(停止中)';
	intervalLabel.textContent = String(hero.autoplay / 1000);
};
hero.subscribe(render);
render();
toggle.addEventListener('change', () => (hero.paused = !toggle.checked));
interval.addEventListener('input', () => (hero.autoplay = Number(interval.value)));

// 複数枚表示: サーバーで描いた HTML と同じく data-slidely だけで動かす
const [cards] = autoInit();
const counter = document.querySelector('#cards-counter')!;
const renderCounter = () => (counter.textContent = `${cards.index + 1} / ${cards.count}`);
cards.subscribe(renderCounter);
renderCounter();

// テスト (tests/vanilla.spec.ts) から呼べるように
Object.assign(window, { slidely: { autoInit, createSlider } });
