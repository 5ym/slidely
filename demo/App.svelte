<script lang="ts">
	import { createSlider, type SliderCore, type SliderOptions } from 'svelte-slider';
	import type { Attachment } from 'svelte/attachments';

	/** createSlider を {@attach} で付け、状態の変化を $state に写す */
	function slidely(options: SliderOptions, onChange: (s: SliderCore) => void): Attachment<HTMLElement> {
		return (node) => {
			const s = createSlider(node, options);
			onChange(s);
			s.subscribe(() => onChange(s));
			return () => s.destroy();
		};
	}

	let hero = $state<SliderCore>();
	let heroState = $state({ playing: false, paused: false, autoplay: 4000 });
	let cardsState = $state({ index: 0, count: 0 });

	const slides = [
		{ title: 'スワイプ', text: '指に吸い付くドラッグと、端でのラバーバンド。', hue: 210 },
		{ title: 'フリック', text: '離した瞬間の速さで、ネイティブアプリのように素早く収まります。', hue: 280 },
		{ title: '縦スクロール', text: '縦に動かしたときはページのスクロールを邪魔しません。', hue: 340 },
		{ title: 'ヘッドレス', text: '見た目は持たず、状態と属性だけを提供します。', hue: 30 },
		{ title: 'アクセシブル', text: '矢印キー・Home / End、ARIA 属性に対応。', hue: 150 }
	];
</script>

<main class="container">
	<hgroup>
		<h1>Svelte Slider</h1>
		<p>
			フリックの速さに合わせて素早く収まる、scroll-snap ベースのヘッドレススライダー。サンプルは Blades CSS でスタイリングしています。
			このページは Svelte から、<a href="./vanilla.html">こちら</a>はフレームワークなしで同じ API を使っています。
		</p>
	</hgroup>

	<section>
		<h2>基本</h2>
		<div
			class="carousel"
			role="region"
			aria-label="機能紹介"
			{@attach slidely({ autoplay: 4000 }, (s) => {
				hero = s;
				heroState = { playing: s.playing, paused: s.paused, autoplay: s.autoplay };
			})}
		>
			<div class="viewport" data-slidely-viewport>
				{#each slides as s, i (s.title)}
					<a href="#{i + 1}" class="slide" style:--hue={s.hue}>
						<strong>{s.title}</strong>
						<span>{s.text}</span>
					</a>
				{/each}
			</div>

			<nav class="controls">
				<button class="outline secondary" data-slidely-prev>←</button>
				<div class="dots" data-slidely-dots></div>
				<button class="outline secondary" data-slidely-next>→</button>
			</nav>
		</div>

		<fieldset class="grid">
			<label>
				<input type="checkbox" role="switch" checked={!heroState.paused} onchange={() => hero && (hero.paused = !hero.paused)} />
				自動スライド {heroState.playing ? '(再生中)' : '(停止中)'}
			</label>
			<label>
				間隔 {heroState.autoplay / 1000} 秒
				<input
					type="range"
					min="1000"
					max="8000"
					step="500"
					value={heroState.autoplay}
					oninput={(e) => hero && (hero.autoplay = Number(e.currentTarget.value))}
				/>
			</label>
		</fieldset>
	</section>

	<section>
		<h2>複数枚表示</h2>
		<p>
			スライドの幅は利用側の CSS で自由に決められます。スナップ位置は各スライドの左端です。
			前後ボタンとドットは、対応ブラウザでは CSS の <code>::scroll-button</code> /
			<code>::scroll-marker</code> だけで描いています(未対応のブラウザでは JS のボタン)。
		</p>
		<div
			class="carousel"
			role="region"
			aria-label="カード"
			{@attach slidely({ autoplay: 0, rewind: false }, (s) => (cardsState = { index: s.index, count: s.count }))}
		>
			<div class="viewport card-viewport" data-slidely-viewport>
				{#each { length: 8 } as _, i (i)}
					<article class="card-slide">
						<header>カード {i + 1}</header>
						<p>幅 80% / 2 枚 / 3 枚とブレークポイントごとに変わります。</p>
					</article>
				{/each}
			</div>
			<nav class="controls card-fallback">
				<button class="outline secondary" data-slidely-prev>←</button>
				<small>{cardsState.index + 1} / {cardsState.count}</small>
				<button class="outline secondary" data-slidely-next>→</button>
			</nav>
		</div>
	</section>
</main>
