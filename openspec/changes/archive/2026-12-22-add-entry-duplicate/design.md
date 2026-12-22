# Design

## Context

- 動機は [proposal.md](proposal.md) を参照。
- 現在の記録一覧の行 `components/time-entries/EntryItem.tsx` は、終了した記録に「再開」ボタンを置き、すべての記録の `DropdownMenu`（「その他の操作」）に「削除」だけを置いている。
- タイムラインの帯の編集パネル `components/time-entries/TimelineEntryEditor.tsx` にも `DropdownMenu` があるが、今回の対象外とする。
- `lib/time-entries/actions.ts` には、id を受け取る `resumeEntryAction`・`deleteEntryAction` と、終了済みの記録を追加する `createEntryAction` がある。
- `lib/time-entries/repository.ts` の `createEntry` は、記録中の記録には触れずに終了済みの記録を追加し、`listEntriesBetween` は `desc(timeEntries.startedAt), desc(timeEntries.id)` の順で返す。

## Goals / Non-Goals

**Goals:**

- 既存の `createEntry` と `DropdownMenu` を再利用し、最小の変更で終了した記録の複製を実現する。
- サーバー側でも記録中・存在しない記録・不正な id の複製を防ぐ。
- 新しい依存パッケージは追加しない。

**Non-Goals:**

- タイムライン編集パネルのメニューへの「複製」追加。
- 複製前に入力欄を開いて編集する複製フローや、時刻の自動シフト・自動フォーカス。

## Decisions

### 文言とアイコン

- `lib/messages.ts` の `timeEntries.actions.duplicate` に `"複製"`（名詞形）を追加する。
- アイコンは `lucide-react` の `Copy` を使う。

### サーバーアクション `duplicateEntryAction(id: number)`

- `lib/time-entries/actions.ts` に、`resumeEntryAction` と同じ `(id: number): Promise<ActionState>` の形で `duplicateEntryAction` を追加する。
- `isValidId(id)` と `getEntry(db, id)` で元の記録を取得し、見つからない場合や `entry.endedAt === null`（記録中）の場合は何も保存せず `notFound` を返す。
- 終了済みであれば、既存の `createEntry(db, { taskName: entry.taskName, projectId: entry.projectId, startedAt: entry.startedAt, endedAt: entry.endedAt }, new Date())` を呼び、`refresh()` して `{ ok: true }` を返す。
- `createEntry` を使うことで、記録中の記録には触れず、アーカイブ済みプロジェクトの ID もそのまま保持でき、日をまたぐ記録でも既存の分割処理と一貫する。
- **検討した代替案**: クライアントのフォーム値（`FormData`）を `createEntryAction` に送る。アーカイブ済みプロジェクトが `readProjectId` で弾かれる点と、入力中の未保存・不正値と混ざる点を避けるため、DB の保存済み記録を id 指定で複製する専用アクションを採る（`resumeEntryAction` と同じ設計）。

### 一覧行 `EntryItem.tsx` のメニュー構成

- `!isRunning` のときだけ `DropdownMenu` の `items` 先頭に `{ label: t.actions.duplicate, icon: Copy, onSelect: handleDuplicate }` を置き、その下に既存の「削除」（`variant: "danger"`）を置く（`ProjectItem`・`ClientItem` の通常操作 → 危険操作の順と統一）。
- 複製は破壊的操作ではないため確認ダイアログは出さない。
- `useTransition` で実行状態を管理し、削除中・複製中はいずれもメニューボタンを `disabled`（`deleting || duplicating`）にして二重実行を防ぐ。エラー時は `duplicateError` を `rowError` に合流して行に `role="alert"` で表示する。
- `listEntriesBetween` は `desc(startedAt), desc(id)` 順のため、新しく追加された記録は元の記録のすぐ上に現れる。

### テスト方針

- `lib/time-entries/actions.test.ts`: `duplicateEntryAction` について、終了済み記録の複製と `refresh()`、プロジェクト・アーカイブ済みプロジェクトの引き継ぎ、タスク名が空の記録、記録中の記録があっても影響しないこと、記録中の記録の id を渡すと複製せず `notFound` を返すこと、不正・存在しない id で `notFound` を返すことをテストする。
- `components/time-entries/EntryItem.test.tsx`: 終了した記録のメニューに `Copy` アイコンと「複製」が「削除」の上にあること、確認なしで `duplicateEntryAction(entry.id)` が呼ばれること、失敗時に行エラーが表示されること、記録中の記録のメニューには「複製」がなく「削除」だけであることをテストする。
- `components/time-entries/EntryList.test.tsx`・`TodayEntries.test.tsx`・`HistoryContent.test.tsx`: `@/lib/time-entries/actions` のモックに `duplicateEntryAction: vi.fn()` を追加する。

## Risks / Trade-offs

- **[同じ開始・終了時刻の記録が 2 件並ぶため、複製直後にどちらが新しい行か分かりにくい場合がある]** → `desc(startedAt), desc(id)` により `id` の大きい新しい行が元の行のすぐ上に並び、日ごとの合計時間や件数も即座に増える。必要ならその場で時刻やタスク名を編集できる。
- **[行の入力欄を編集して未保存のまま「複製」を押した場合、DB 上の保存済みの値が複製される]** → メニューボタンを選ぶと先に `blur` で保存が走るため通常は最新値になる。エラーが残って未保存のときは保存済みの値が複製される（`resumeEntryAction` と同じ挙動）。
