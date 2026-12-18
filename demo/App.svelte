<script lang="ts">
	import { Slider } from 'svelte-slider/svelte';

	const hero = new Slider({ autoplay: 4000 });
	const cards = new Slider({ autoplay: 0, rewind: false });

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
		<p>フリックの速さに合わせて素早く収まる、scroll-snap ベースのヘッドレススライダー。サンプルは Blades CSS でスタイリングしています。<a href="./vanilla.html">フレームワークなしの例</a></p>
	</hgroup>

	<section>
		<h2>基本</h2>
		<div class="carousel" {...hero.root} aria-label="機能紹介">
			<div class="viewport" {...hero.viewport}>
				{#each slides as s, i (s.title)}
					<a href="#{i + 1}" class="slide" style:--hue={s.hue} {...hero.slide(i)}>
						<strong>{s.title}</strong>
						<span>{s.text}</span>
					</a>
				{/each}
			</div>

			<nav class="controls">
				<button class="outline secondary" {...hero.prevButton}>←</button>
				<div class="dots">
					{#each { length: hero.count } as _, i (i)}
						<button {...hero.dot(i)}></button>
					{/each}
				</div>
				<button class="outline secondary" {...hero.nextButton}>→</button>
			</nav>
		</div>

		<fieldset class="grid">
			<label>
				<input type="checkbox" role="switch" checked={!hero.paused} onchange={() => (hero.paused = !hero.paused)} />
				自動スライド {hero.playing ? '(再生中)' : '(停止中)'}
			</label>
			<label>
				間隔 {hero.autoplay / 1000} 秒
				<input type="range" min="1000" max="8000" step="500" bind:value={hero.autoplay} />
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
		<div class="carousel" {...cards.root} aria-label="カード">
			<div class="viewport card-viewport" {...cards.viewport}>
				{#each { length: 8 } as _, i (i)}
					<article class="card-slide" {...cards.slide(i)}>
						<header>カード {i + 1}</header>
						<p>幅 80% / 2 枚 / 3 枚とブレークポイントごとに変わります。</p>
					</article>
				{/each}
			</div>
			<nav class="controls card-fallback">
				<button class="outline secondary" {...cards.prevButton}>←</button>
				<small>{cards.index + 1} / {cards.count}</small>
				<button class="outline secondary" {...cards.nextButton}>→</button>
			</nav>
		</div>
	</section>
</main>
