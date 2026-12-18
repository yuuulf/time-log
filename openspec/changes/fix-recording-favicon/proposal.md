# Proposal

## Why

タスクの記録を開始しても、Chrome タブのファビコンが記録中の絵に切り替わらず通常状態のままになることや、記録中に 2〜3 時間ほど経過したあとなど、いつの間にか通常状態に戻っていることがある（ダークモードで発生し、サイドバーの「記録中のタスク」は記録中のまま正しく表示されている）。

調査の結果、次の 2 つの原因が見つかった。

- **Next.js / React との競合**: `app/layout.tsx` の `metadata.icons` が出力する `<link rel="icon">` を、`RecordingFavicon` が React の管理外から `setAttribute("href", ...)` で書き換えている。発火条件が `[recording, pathname]` のみのため、同じページ内でのクエリパラメータ変更（`/history` や `/summary` の期間・絞り込み変更で Next.js の `<Head>` が `key` の変化により再マウントされる）、ページ遷移時の `useDeferredValue` / `<Suspense name="Next.Metadata">` による遅延解決、`refresh()` / `router.refresh()`（Server Action やタブ復帰時の `RefreshOnVisible`）による `head` 再取得で通常用 `<link>` が作り直されると追いつけない。
- **Chrome の更新漏れ・取り違え**: 既存の `<link rel="icon">` の `href` 属性を `setAttribute` で書き換えるだけでは、Chrome がファビコンを再評価・再描画しないことがある。また、`media` なしのライト用と `media="(prefers-color-scheme: dark)"` のダーク用の 2 本を並べたまま書き換える点も不安定になりやすい。なお、React 19 はホイスティングした `<link>` のアンマウント時に `parentNode.removeChild` を直接呼ぶため、`metadata.icons` を残したまま DOM から `remove()` するとクラッシュする。

## What Changes

- `app/layout.tsx` の `metadata.icons` を削除し、Next.js の `<Head>` からは `<link rel="icon">` を出力しない。
- `components/layout/RecordingFavicon.tsx` が React 19 で `<head>` にホイスティングされる `<link rel="icon" />` を直接返してファビコンを一元管理する。クライアントでは `matchMedia("(prefers-color-scheme: dark)")` で現在のテーマに対応する 1 本だけを `key={href}` で描画し、記録状態やテーマが変わったときに DOM 要素ごと差し替える。

### スコープ外（やらないこと）

- ファビコンの画像ファイル（`public/icon-*.png`）の変更。
- サイドバーや画面上部のアプリ名ロゴ（`AppLogo`）の変更。
- ほかのタブへの即時反映（`BroadcastChannel` や定期ポーリングの追加）。
- `generateMetadata` による動的メタデータ化。

## Capabilities

### New Capabilities

（なし）

### Modified Capabilities

- `app-shell`: 「記録中のファビコン」の要件に、同じページ内での表示条件（期間・絞り込み等）の変更時、記録中のまま別タブから戻ったとき、ページを開いたままライト／ダークを切り替えたときにも適切なファビコンを維持することを明記する。

## Impact

- `app/layout.tsx`・`app/layout.test.tsx`: `metadata.icons` を削除し、関連テストを更新する。
- `components/layout/RecordingFavicon.tsx`・`components/layout/RecordingFavicon.test.tsx`: `<link rel="icon" />` の直接描画と `matchMedia` による出し分けに書き換え、テストを更新する。
- `components/layout/RunningTaskView.test.tsx`: ファビコン確認のテストを更新する。
- DB のスキーマ・マイグレーション: 変更なし。
- `README.md`: 更新不要（91 行目の既存の記述が意図どおりの振る舞いをすでに説明しているため。タスクの最後にあらためて確認する）。
