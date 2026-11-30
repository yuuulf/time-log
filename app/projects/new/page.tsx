import { Suspense } from "react";
import { ProjectFormView } from "@/components/projects/ProjectFormView";
import { messages } from "@/lib/messages";

/** プロジェクトの登録画面。詳細画面と同じ並びで入力し、「作成」で作成する */
export default function NewProjectPage() {
  return (
    <main className="mx-auto w-full max-w-3xl min-w-0 flex-1 px-4 py-6">
      {/* クライアントの選択肢はリクエストごとに読むので、<Suspense> の中で待つ */}
      <Suspense
        fallback={
          <p className="text-sm text-muted">{messages.projects.loading}</p>
        }
      >
        <ProjectFormView />
      </Suspense>
    </main>
  );
}
