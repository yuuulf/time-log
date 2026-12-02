# Design

## Context

- **プルダウンの値の送り方**
  - 記録の開始（`StartStopForm`）、タイムラインの追加（`TimelineEntryEditor` の `CreateEditor`）、プロジェクトの登録（`ProjectForm` → `ProjectFields`）は、選んだ id を state に持ち、`<input type="hidden">` で送る。
  - プルダウンの表示は「state の id を今の選択肢から探し、なければなし」で決めている。一方、hidden の欄は state の id をそのまま送る。
- **画面の state は、画面を離れても残る**
  - `refresh()` や移動で選択肢（props）が新しくなっても、選んだ id の state はそのまま残る。cacheComponents の Activity のためで、`node_modules/next/dist/docs/01-app/02-guides/preserving-ui-state.md` に説明がある。
  - 登録画面の入力値と `useActionState` の誤りも同じく残り、初期値に戻すのは作成に成功したときだけ。
- **サーバーのプロジェクトの確かめ方**
  - `lib/time-entries/actions.ts` の `readProjectId` は、プロジェクトがあるかだけを確かめ、アーカイブしたかどうかを見ない。
  - 記録の再開は、元の記録のタスク名と projectId を hidden の欄に入れて `startEntryAction` で送っている。
- **プロジェクトの詳細画面（`ProjectDetail`）**
  - 名前・説明はフォーカスが外れたときに、色・クライアントは選んだときに、全項目を送って保存する。
  - 名前・説明を保存済みの値に戻したとき（フォーカスを外す・Escape）は、その欄の誤りを消すだけで、ほかの欄に保存していない値が残っていても送らない。
- **名前の重複**
  - プロジェクトは `findProjectByName`、クライアントは `findClientByName` で、前後の空白を除いた名前を BINARY 照合の完全一致で比べている。一意インデックスも同じ。

## Goals / Non-Goals

**Goals:**

- プルダウンで送る値と、画面に表示している選択を同じものから作る。
- アーカイブしたプロジェクトを新しく紐づけることを、画面とサーバーの両方で防ぐ。

**Non-Goals:**

- 一覧の行のプロジェクトの扱い（今のままで、表示と送る値は同じ state から作っている）。
- 名前の比べ方を変えること。

## Decisions

### 送る値は表示中の選択から作る

- **記録の開始・タイムラインの追加**
  - `const selected = projects.find((p) => p.id === projectId) ?? null` を求め、プルダウンの `value` と hidden の値の両方に使う（hidden は `selected ? String(selected.id) : ""`）。
- **プロジェクトの登録**
  - `ProjectFields` の hidden の `clientId` を、表示中の `selectedClient` から作る。
  - 詳細画面は hidden を使わない（`named` でない）ので影響しない。
- 代案: 選択肢が変わったら、state の id を effect で null に戻す。描いたあとに直すことになり、一瞬古い表示が出る。表示と送る値を同じ式から作るほうが単純なため採らない。

### アーカイブしたプロジェクトをサーバーで断る

`readProjectId(db, value, current?)` にして、次のように読む。

| 値 | 結果 |
| --- | --- |
| 空 | プロジェクトなし（null） |
| 値が不正・プロジェクトがない | 今までどおり `projectNotFound` |
| アーカイブ済みで、`current`（今紐づいているプロジェクト）と違う | 新しい `projectUnavailable`（`projectId` に「選んだプロジェクトは選べなくなりました。ページを読み込み直してください。」） |
| それ以外 | そのプロジェクト |

- 呼ぶ側:
  - `startEntryAction`・`createEntryAction`: `current` なし（アーカイブしたプロジェクトは断る）
  - `updateEntryAction`: 記録の今の `projectId` を `current` に渡す
- 戻り値は判別できる形にする（`{ ok: true; projectId } | { ok: false; state }`）。

### 記録の再開は記録の id から始める

- 新しい `resumeEntryAction(id)` は、記録を読み、そのタスク名と projectId で `startEntry` する。
  - アーカイブの確認はしない（元の記録と同じプロジェクトで始める spec のとおり）。
  - 記録がなければ `notFound` を返す。
- `EntryItem` の再開のフォームは、hidden のタスク名・projectId をやめ、`resumeEntryAction` を記録の id で呼ぶ。
- 代案: `startEntryAction` に「再開」の印を送って、アーカイブの確認を飛ばす。クライアントから送られた projectId を信じることになるため採らない。記録の id から読めば、送られる値は id だけになる。

### 登録画面を離れたら初期化する

- `ProjectForm`・`ClientForm` は、外側の部品と内側の部品（今のフォームの中身）に分ける。
- 外側の部品は `key` の数を state に持ち、`useLayoutEffect` の cleanup で 1 増やす。この処理は `components/ui/useResetOnHide.ts` の hook にまとめ、両方の画面で使う。Activity が画面を隠すときに cleanup が走るので、次に表示したときは内側の部品が作り直され、入力値も `useActionState` の誤りも初期化される。
- 代案:
  - `useRouter().bfcacheId` を key にする。docs で移行用とされているため採らない。
  - `useActionState` に RESET を足す。入力値と誤りの両方を戻す処理が要り、作り直すほうが単純なため採らない。
- ブラウザの「戻る」で戻ったときも初期化される。登録画面の下書きを残す要望はないため、これでよい。

### プロジェクトの詳細画面: 戻したときも、ほかに保存していない欄があれば送る

- 名前・説明を保存済みの値に戻したとき（フォーカスを外す・Escape）は、ほかの欄（色・クライアントを含む）に保存済みと違う値があれば、その値で保存し直す。
- どの欄も保存済みと同じなら、誤りの表示をすべて消す。一覧の行の扱い（`fix-entry-edit-sync`）と同じ考え方。
- **同名の誤りを付ける欄**
  - `updateProjectAction` で、名前は保存済みと同じで、クライアントだけが違うときは、`clientId` に新しい文言 `nameTakenInClient`（「選んだクライアントに同じ名前のプロジェクトがあります。」）を付ける。
  - それ以外は今までどおり `name` に付ける。

### 一覧で説明を渡さない

`ProjectsView` は `ArchivedProjectsView` と同じく `{ id, name, color, client }` だけを渡す。`ProjectsContent`・`ProjectItem` の props の型も合わせる。

## Risks / Trade-offs

- **[`fix-entry-edit-sync` との重なり]**
  - どちらも `lib/time-entries/actions.ts` の `updateEntryAction` と `lib/messages.ts` を変える。
  - このブランチは `fix-entry-edit-sync` の上に rebase し、重なりを解いてある（実装後に対応）。`fix-entry-edit-sync` の PR を先にマージする。
- **[古い画面での再開]**
  - 再開は記録の id から読むので、別のタブで直したタスク名で始まる。画面に出ている古いタスク名ではないが、記録の今の値で始めるほうが正しい。
