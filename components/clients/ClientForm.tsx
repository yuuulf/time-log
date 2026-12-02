"use client";

import { startTransition, useActionState, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { TextButton } from "@/components/ui/TextButton";
import { useResetOnHide } from "@/components/ui/useResetOnHide";
import {
  createClientAction,
  type ClientActionState,
} from "@/lib/clients/actions";
import { messages } from "@/lib/messages";
import {
  ClientBackLink,
  ClientFields,
  type ClientFieldValues,
} from "./ClientFields";

const t = messages.clients;

const emptyValues: ClientFieldValues = { name: "", note: "" };

/**
 * クライアントの登録画面のフォーム。詳細画面と同じ並びで、「作成」で作成して一覧に戻る。
 * 入力エラーのときは作成せず、入力した値を残す。画面を離れて開き直したら、最初の状態に戻す
 */
export function ClientForm() {
  const formKey = useResetOnHide();
  return <ClientFormBody key={formKey} />;
}

function ClientFormBody() {
  const id = useId();
  const router = useRouter();
  // 入力エラーのときに入力した値を残すため、値は state で持つ
  const [values, setValues] = useState(emptyValues);
  const [state, action, saving] = useActionState(
    async (prev: ClientActionState, formData: FormData) => {
      const result = await createClientAction(prev, formData);
      if (result.ok) {
        // ページを移っても登録画面の state は残る（cacheComponents の Activity）ため、
        // 次に「新規作成」を開いたときに前回の入力が出ないよう初期値に戻す
        setValues(emptyValues);
        // 作成で一覧は読み直されているので、そのまま一覧に戻る
        router.push("/clients");
      }
      return result;
    },
    {},
  );
  const errors = state.errors ?? {};

  return (
    // <form action> は送信後にフォームをリセットするため、プロジェクトの登録画面と同じく
    // 送信は onSubmit で受けて action を呼ぶ
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        startTransition(() => action(formData));
      }}
      className="space-y-6"
    >
      {/* 見出しの下はほかのページと同じ 16px（外側の space-y-6 の 24px を詰める） */}
      <div className="mb-4 space-y-2">
        <ClientBackLink />
        <h1 className="text-xl font-bold text-foreground">{t.formHeading}</h1>
      </div>
      <ClientFields
        idPrefix={id}
        values={values}
        errors={errors}
        onChange={(field, value) => setValues({ ...values, [field]: value })}
        named
      />
      {errors.form && (
        <p role="alert" className="text-sm text-danger">
          {errors.form}
        </p>
      )}
      {/* 作成ボタンは各項目の下の右端に置く */}
      <div className="flex justify-end">
        <TextButton type="submit" variant="primary" disabled={saving}>
          {t.actions.createSubmit}
        </TextButton>
      </div>
    </form>
  );
}
