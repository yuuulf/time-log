# Tasks

## 1. クライアントのデータとロジック

- [x] 1.1 `lib/db/schema.ts` に `clients` テーブルと `projects.client_id`（外部キー、restrict、インデックス）を加え、`npm run db:generate` で `0003_add_clients` を作り、既存のクライアント名を移す SQL を書き足す（design「マイグレーション」）。`lib/db/migrations.test.ts` で、クライアント名「A 社」のプロジェクト 2 件・前後に空白のある「A 社 」・空のプロジェクトから、クライアント 1 件の作成と紐づけ、空のプロジェクトは null になることを確かめる（コミット: クライアントのテーブルを追加）
- [x] 1.2 `lib/clients/validation.ts` に `validateClientInput` を作る（クライアント名は必須・100 文字以内、備考は 1000 文字以内、前後の空白を除く）。エラーの文言は `messages.clients.errors` に置く。`validation.test.ts` で空・101 文字・1001 文字・空白の除去をテストする（コミット: クライアントの入力チェックを追加）
- [x] 1.3 `lib/clients/repository.ts` に一覧（アーカイブの有無・登録順）・取得・名前での検索・作成・編集・アーカイブ／解除・削除（紐づいたプロジェクトがあれば `"in-use"`）と、クライアントに紐づいたプロジェクトの一覧（アーカイブ済みを含む、登録順）を作る。`repository.test.ts` でそれぞれをテストする（コミット: クライアントのリポジトリを追加）
- [x] 1.4 `lib/clients/actions.ts` に作成・編集・削除・アーカイブ・解除の Server Actions を作る（名前の重複はアーカイブ済みも含めて比べ、一意インデックスの違反も同じ文言にする）。`actions.test.ts` で作成・重複・見つからない・紐づいたプロジェクトがあると削除できないことをテストする（コミット: クライアントの操作を追加）

## 2. クライアントの画面

- [x] 2.1 `messages.clients` に画面の文言を加え、「クライアント」ページ（`app/clients/page.tsx`・`ClientsView`・`ClientsContent`・`ClientItem`）を作る。一覧はクライアント名（詳細へのリンク）だけと「その他の操作」（「アーカイブ」「削除」、削除は確認と削除できない旨の表示）、見出しの横に「新規作成」「アーカイブ済み」、空の文言。`ClientsContent.test.tsx`・`ClientItem.test.tsx` で spec「クライアントの一覧」「クライアントの削除」「クライアントのアーカイブ」のシナリオをテストする（コミット: クライアントの一覧画面を追加）
- [x] 2.2 登録画面（`app/clients/new/page.tsx`・`ClientFields`・`ClientForm`）を作る。一覧へ戻るリンク・見出し「クライアントの作成」・クライアント名・備考・右寄せの「作成」。`ClientForm.test.tsx` で登録・空・重複・長すぎるときに値が残ることをテストする（コミット: クライアントの登録画面を追加）
- [x] 2.3 詳細画面（`app/clients/[id]/page.tsx`・`ClientDetailView`・`ClientDetail`）を作る。クライアント名・備考のその場の編集（blur・Enter・Escape）、紐づいているプロジェクトの名前（プロジェクトの詳細へのリンク、入力欄なし）、紐づいたプロジェクトがない旨、アーカイブ済みの旨、見つからない旨。`ClientDetail.test.tsx` で spec「クライアントの詳細」「クライアントの編集」のシナリオをテストする（コミット: クライアントの詳細画面を追加）
- [x] 2.4 アーカイブ済みの画面（`app/clients/archived/page.tsx`・`ArchivedClientsView`・`ArchivedClientsContent`）を作る。一覧へ戻るリンク、クライアント名だけの一覧、メニューは「アーカイブ解除」「削除」、空の文言。`ArchivedClientsContent.test.tsx` でテストする（コミット: アーカイブ済みのクライアントの画面を追加）
- [x] 2.5 サイドバーのページのリンクに「クライアント」（`/clients`）を「プロジェクト」の後に加える。`SidebarNav.test.tsx` で並びと、`/clients`・`/clients/1`・`/clients/new`・`/clients/archived` で「クライアント」だけが選ばれた表示になることをテストする（コミット: サイドバーにクライアントのリンクを追加）

## 3. プロジェクトのクライアントを選択式にする

- [x] 3.1 `components/clients/ClientPicker.tsx` を作る（design「プロジェクトのクライアントの選択」）。`ClientPicker.test.tsx` で選択肢の順（「クライアントなし」が先頭）、選ぶと `onChange` が呼ばれる、キーボード操作、選択肢にないアーカイブ済みのクライアントがボタンに表示されることをテストする（コミット: クライアントのプルダウンを追加）
- [x] 3.2 `lib/projects/repository.ts` の `listProjects`・`getProject` で、紐づいたクライアント（`{ id, name } | null`）を合わせて返す。`repository.test.ts` でクライアントあり・なし・アーカイブ済みのクライアントの場合をテストする（コミット: プロジェクトに紐づいたクライアントを読む）
- [x] 3.3 プロジェクトのクライアントを `clientId` での選択に切り替える: `validateProjectInput` の `clientName` を `clientId` に、actions でクライアントの存在とアーカイブを確かめる（今のアーカイブ済みのクライアントのままは保存できる、外部キーの違反も同じ文言）、`ProjectFields`（`ClientPicker` と hidden の `clientId`）・`ProjectForm`（選択肢を渡す `ProjectFormView` と `app/projects/new/page.tsx` の `<Suspense>`）・`ProjectDetail`（選んだときに保存）・`ProjectItem` と一覧の View（クライアント名の表示）を直し、`messages.projects` のクライアント名の文言を入れ替える。`validation.test.ts`・`actions.test.ts`・`ProjectFields.test.tsx`・`ProjectForm.test.tsx`・`ProjectDetail.test.tsx`・`ProjectItem.test.tsx` などで spec の projects の差分のシナリオをテストする（コミット: プロジェクトのクライアントを選択式にする）
- [x] 3.4 `projects.client_name` を schema から外し、`npm run db:generate` で `0004_drop_project_client_name` を作る。`migrations.test.ts` に、`0004` の後もプロジェクトと紐づけが残ることを加え、`npm test`・`npm run typecheck` が通ることを確かめる（コミット: プロジェクトのクライアント名の列を削除）
- [x] 3.5 クライアント・プロジェクトの登録画面で、作成できたら入力を初期値（空・先頭の色・「クライアントなし」）に戻してから一覧に戻る（cacheComponents ではページの移動で前のページの state が残るため、次に「新規作成」を開くと前回の入力が残っていた。design「登録画面の入力のリセット」）。`ClientForm.test.tsx`・`ProjectForm.test.tsx` で作成できたら欄が初期値に戻ること、エラーのときは残ることをテストする（コミット: 作成後に登録画面の入力を初期値に戻す）

## 4. ドキュメント

- [x] 4.1 README の「使い方」で、サイドバーの移動先に「クライアント」を加え、プロジェクトのクライアントを選ぶ説明に直し、クライアント画面（一覧・作成・詳細でのその場の編集と紐づいたプロジェクト・アーカイブ・削除できない条件）の説明を加える。既存のクライアント名がクライアントに引き継がれることも書く（コミット: README にクライアントの説明を追加）
- [x] 4.2 `openspec/specs/projects/spec.md` の目的（Purpose）の「クライアント名」を「クライアント」に直す（アーカイブでは Purpose は同期されないため。コミット: projects の spec の目的を更新）

## 5. 確認

- [x] 5.1 `npm run format` / `npm run lint` / `npm run typecheck` / `npm test` / `npm run build` がすべて成功することを確かめる。フォーマットで差分が出たら機能変更とは別のコミットにする
- [x] 5.2 クライアント名入りのプロジェクトがある DB（普段使いの DB のコピーか、main の版で作った DB）で `npm run build` したアプリ（普段使いのアプリと重ならないポート）を開き、マイグレーションでクライアントが引き継がれることを確かめる
- [x] 5.3 同じアプリで spec のシナリオをブラウザで確認する: クライアントの一覧・作成・詳細の編集と紐づいたプロジェクト・アーカイブと解除・削除できない場合、プロジェクトの登録と詳細でのクライアントの選択（アーカイブ済みのクライアントの表示を含む）、サイドバーの選ばれた表示、幅 375px での表示、ライト・ダークの見た目
- [x] 5.4 README.md の更新が要るかを確かめる（4.1 のほかに直すところがないか）
- [x] 5.5 一時的な worktree で change をアーカイブし、`openspec validate --all --strict` が通ることを確認してから PR を作成し、CI のチェックがすべて成功することを確認する

## Workflow follow-up

- 実装は main から切った新しいブランチ（`add-clients`）で行う
- マージ後に普段使いを更新する前に `npm run local:backup` でバックアップを取る
- PR のレビューで spec と実装の整合を確かめ、tasks.md がすべて完了してから `archive` ラベルを付ける
