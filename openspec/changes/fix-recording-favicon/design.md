# Design

## Context

- 動機は [proposal.md](proposal.md) を参照。
- 現在は `app/layout.tsx` の `metadata.icons` で通常用の 2 本（ライト用 `media` なし、ダーク用 `media="(prefers-color-scheme: dark)"`）を出力し、`Sidebar` 内の `<Suspense>` 配下にある `RunningTask` → `RunningTaskView` が描く `RecordingFavicon`（Client Component）が `document.head` の `link[rel="icon"]` の `href` を `setAttribute` で書き換えている。
- `lib/time-entries/actions.ts` は各操作の末尾で `refresh()` を呼び、`components/layout/RefreshOnVisible.tsx` はタブ復帰時に `router.refresh()` を、`components/time-entries/useLiveNow.ts` は日付またぎ時に `router.refresh()` を呼ぶ。
- `next.config.ts` では `cacheComponents: true` と `partialPrefetching: true` が有効になっている。Next.js 16.4.6 の App Router は `createHeadKey` にクエリパラメータ（search params）を含め、`<Head>` には `useDeferredValue` と `<Suspense name="Next.Metadata">` を使うほか、`RefreshAll` ポリシーでも `head` セグメントを再取得対象にする。
- React 19.3.0 は `<link rel="icon">` を `<head>` にホイスティングし、アンマウント時に `instance.parentNode.removeChild(instance)` を直接呼ぶ。

## Goals / Non-Goals

**Goals:**

- Next.js の `<Head>` と `<link rel="icon">` の所有権を分離し、記録状態とテーマに合ったファビコンを常に安定して表示する。
- クライアントでは状態・テーマ変化のたびに `<link rel="icon">` の DOM 要素ごと差し替え、かつ 1 本に絞ることで Chrome の更新漏れを防ぐ。
- 新しい依存パッケージは追加しない。

**Non-Goals:**

- `public/icon-*.png` の画像変更や `AppLogo` の変更。
- `generateMetadata` によるサーバー側での動的ファビコン出力。
- ほかのタブへの即時同期（`BroadcastChannel` やポーリング）。

## Decisions

### `app/layout.tsx` から `metadata.icons` を削除する

`metadata` には `title` と `description` のみを残し、`icons` の定義と不要になる `favicons`・`darkFaviconMedia` の import を削除する。これにより Next.js の `<Head>` が `<link rel="icon">` を生成・再マウントしなくなり、`RecordingFavicon` と競合しなくなる。

### `RecordingFavicon` が React 19 のホイスティング `<link>` を直接描画する

`components/layout/RecordingFavicon.tsx` は DOM を命令的に書き換える `applyFavicons`、`usePathname()` の依存、`useEffect` クリーンアップでの `applyFavicons(false)` を廃止し、JSX で `<link rel="icon" ... />` を直接返して React 19 に `<head>` への挿入・削除を任せる。

- React が要素を所有するため、ノードの差し替え時に `parentNode.removeChild` との不整合が起きない。
- `<Head>` の再マウント（クエリ変更、遷移時の遅延解決、`refresh()`）の影響を受けない。

### `useSyncExternalStore` + `matchMedia` でクライアントでは 1 本に絞って `key` で差し替える

`useSyncExternalStore` で `window.matchMedia?.(darkFaviconMedia)` の `change` イベントを購読し、テーマを `"light" | "dark" | null` として取得する。

- `getServerSnapshot`: 常に `null` を返す（SSR とハイドレーション初回を一致させ、ハイドレーション不一致を防ぐ）。
- `getSnapshot`: `window.matchMedia` がなければ `null`、あれば `media.matches ? "dark" : "light"` を返す。
- `theme !== null`（通常のクライアント）: 該当テーマの URL（`recording` に応じて `favicons.recording[theme]` または `favicons.normal[theme]`）だけを `key={href}` で 1 本だけ `<link key={href} rel="icon" href={href} type="image/png" />` として返す。`recording` や `theme` が変わると `key` が変わるため、React が旧 `<link>` を削除して新しい `<link>` を挿入し、Chrome にも確実に再評価させる。ハイドレーション直後の `null` → `"light" | "dark"` 遷移でも、2 本（`<Fragment>`）から 1 本の新しい `<link>` へ差し替わる。
- `theme === null`（SSR・ハイドレーション初回・`matchMedia` 非対応環境）: ライト用（`media` なし）とダーク用（`media={darkFaviconMedia}`）の 2 本を返す。JavaScript が動かない環境や `matchMedia` がない環境でもライト・ダークの出し分けを維持できる。

### `Sidebar.tsx` の `<Suspense fallback>` には `<link>` を置かない

`RunningTask` は `<Suspense>` の中にあるが、`fallback` には通常用の `<link rel="icon">` を置かない。記録中にページを再読み込みしたとき一瞬通常アイコンが表示されるのを防ぐためと、変更範囲を最小に保つためである。`RunningTask` の解決後に `RecordingFavicon` がその時点の状態に合ったファビコンを 1 回描画する。

### 検討した代替案

- **`generateMetadata` で記録状態を読んで出し分ける**: Next.js の `metadata-elements` は `key` に連番 `i++` を割り当てるため、DOM 上は `<link>` 要素の `href` 書き換えになり、Chrome の更新漏れが残る可能性が高い。また全ページが DB を読む動的メタデータになるため採らない。
- **`metadata.icons` を残したまま `MutationObserver` で `<head>` の変化を監視して書き換える**: React 19 所有ノードを `remove()` するとクラッシュするため `setAttribute` しかできず、Chrome の更新漏れが解消しない。対症療法になるため採らない。

### テスト方針

- `app/layout.test.tsx`: `metadata.icons` が未定義であることを確かめる。
- `components/layout/RecordingFavicon.test.tsx`: `matchMedia` をモックし、ライト／ダークそれぞれで 1 本だけ `<head>` に描画されること、`recording` 切り替え時に `HTMLLinkElement` インスタンス自体が差し替わること、`matchMedia` の `change` イベントで差し替わること、`matchMedia` 未対応時は `media` 付きを含む 2 本が描画されること、アンマウント時に `<head>` から消えることを確かめる。
- `components/layout/RunningTaskView.test.tsx`: `document.head` にテスト側で `<link>` を事前配置する前提を外し、`RunningTaskView` の描画結果として `<head>` に記録中用・通常用の `<link rel="icon">` が出力されることを確かめる。

## Risks / Trade-offs

- **[`RunningTask` の `<Suspense>` 解決前の短い時間だけ `<link rel="icon">` が存在しない]** → 通常は一瞬で解決して描画される。実機でブラウザが `/favicon.ico` への余計な問い合わせを繰り返すなどの問題が見られた場合のみ、`fallback` への配置を再検討する。
- **[`RunningTask` のエラー時やルートレイアウト外のエラー画面（`_global-error`）ではファビコンが出ない]** → 通常の利用経路では発生せず、ファビコンは補助表示であるため許容する。
