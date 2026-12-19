# slidely

A headless slider whose flicks land faster the harder you flick: on release, the settle time (80–350 ms) is set so the initial speed matches your finger. Everything else is native CSS scroll-snap; JS takes over only touch, pen and mouse drags. No framework required.

フリックの速さに合わせて素早く収まる、ヘッドレスのスライダー。土台はブラウザのスクロールと CSS scroll-snap で、
指(タッチ・ペン)とマウスのドラッグだけ JS が受け持ちます。フレームワークに依存しません。

動作サンプル: https://5ym.github.io/slidely/(フレームワークなし: [vanilla.html](https://5ym.github.io/slidely/vanilla.html))

## 仕組み

ブラウザの scroll-snap だけでフリックさせると、慣性で流してから後でスナップ位置へ寄せ直すため、止まるまでに 0.5〜0.6 秒かかります。
そこで指を離したら JS が引き取り、「初速 = 離した瞬間の指の速さ」になる時間(80〜350ms)で次のスライドへ送ります。
移動中に続けてフリックすると、移動先のさらに次へ進みます。

| 機能 | 担当 |
| --- | --- |
| ドラッグ・フリック・端のバウンド | JS |
| トラックパッド・ホイール・矢印キー | ブラウザのスクロール + `scroll-snap` |
| 縦スクロール・ピンチズーム | ブラウザ(`touch-action: pan-y pinch-zoom`) |
| 前後ボタン・ドット・自動スライド・端から反対側へ戻る(rewind)・Home / End | JS |

JS が読み込まれる前も、基本の CSS(`slidely.css`)があればブラウザのスワイプで動きます。
自動スライドはホバー・キーボードフォーカス・スクロール中・タブ非表示中は止まり、`prefers-reduced-motion` ならボタン等での移動はアニメーションしません。

対応していないもの: `dir="rtl"`、`viewport` への `padding` / `scroll-padding`(余白はスライド側へ)、Shadow DOM の中での利用。

## インストール

npm には公開していません。GitHub の `release` ブランチ(ビルド済み)から入れます。`#v6.0.0` のようにタグで固定できます。

```shell
bun add github:5ym/slidely#release
npm i --allow-git=root github:5ym/slidely#release   # npm 12 以降は --allow-git=root が必要
```

ビルドしない場合は `dist/slidely.js`(依存なしの ESM 1 ファイル、型は `slidely.d.ts`)と `dist/slidely.css` を
ASP.NET の `wwwroot` などへコピーして使えます。

## 使い方(HTML・Razor)

決まった構造の HTML に `data-slidely-*` 属性を付け、`autoInit()` を呼びます。

```html
<link rel="stylesheet" href="~/lib/slidely/slidely.css" />

<section data-slidely data-slidely-autoplay="4000" aria-label="お知らせ">
	<div data-slidely-viewport>
		@foreach (var item in Model.Items)
		{
			<div class="slide">@item.Title</div>
		}
	</div>
	<button data-slidely-prev>前へ</button>
	<div data-slidely-dots></div>
	<button data-slidely-next>次へ</button>
</section>

<script type="module">import { autoInit } from '/lib/slidely/slidely.js'; autoInit();</script>
```

| 属性 | 役割 |
| --- | --- |
| `data-slidely` | カルーセル全体。`-autoplay`(ms、0 で無効) / `-rewind="false"` / `-duration`(ms)で設定 |
| `data-slidely-viewport` | 横スクロールするコンテナ。直下の要素がスライド |
| `data-slidely-prev` / `-next` / `-play` | 前後・再生/停止ボタン |
| `data-slidely-dots` | 中にドットのボタンをページ数だけ作る |

スライドの幅は利用側の CSS で決めます(例: `.slide { flex: 0 0 100%; }`)。
スタイルのフックは `data-active`(現在のスライド・ドット)と `data-dragging`(viewport)。
端のバウンド中はスライドに `translate` を当てるので、スライドの `translate` は使わないでください。

JS から付けるときは `createSlider(root, { autoplay, rewind, duration })` で、返り値(`autoInit()` は配列)は次を持ちます。

- 状態: `index` / `count` / `dragging` / `playing` / `canPrev` / `canNext`
- 設定(実行中に変更可): `autoplay` / `paused` / `rewind` / `duration`
- 操作: `next()` / `prev()` / `goTo(i)` / `subscribe(fn)`(状態が変わるたびに呼ぶ。戻り値で解除) / `destroy()`

## Svelte などのフレームワークから

同じ `createSlider` を要素に付けるだけです(Svelte 5 なら `{@attach}`)。

```svelte
<script lang="ts">
	import { createSlider } from 'slidely';
	let index = $state(0);
	const slidely = (node: HTMLElement) => {
		const s = createSlider(node, { autoplay: 4000 });
		s.subscribe(() => (index = s.index));
		return () => s.destroy();
	};
</script>

<section role="region" aria-label="お知らせ" {@attach slidely}>
	<div data-slidely-viewport>{#each items as item}<div class="slide">…</div>{/each}</div>
	<div data-slidely-dots></div>
</section>
```

### v4 からの移行(v5・v6)

- パッケージ名は `svelte-slider` から `slidely` に変わりました(v6)
- Svelte 用の `Slider` クラスはなくなりました。上のように `createSlider` と `data-slidely-*` 属性を使います
- CSS のフックの属性 `data-slider-viewport` / `data-slider-slide` → `data-slidely-viewport` / `data-slidely-slide`

## 開発

```shell
bun install
bun run dev        # 開発サーバー
bun run build      # サンプルサイト(demo/)を build/ に
bun run package    # ライブラリを dist/ に
bun run check      # 型チェック(bun check。Bun 1.5 以上。.svelte は Node と @typescript/native で読む)
bun run test:unit  # 計算の単体テスト(bun test)
bun run test       # ブラウザでの操作テスト(Playwright。Svelte とフレームワークなしのサンプルの両方)
```

`m` への push でテストが通ると、サンプルサイトを GitHub Pages へ、ビルド済みライブラリを `release` ブランチへ置きます。
`version` を上げるとそのタグも作られます。

## ライセンス

MIT
