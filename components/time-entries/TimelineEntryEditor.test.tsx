import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  createEntryAction,
  deleteEntryAction,
  updateEntryAction,
} from "@/lib/time-entries/actions";
import { messages } from "@/lib/messages";
import type { EntryItemData } from "./EntryItem";
import { TimelineEntryEditor } from "./TimelineEntryEditor";

vi.mock("@/lib/time-entries/actions", () => ({
  createEntryAction: vi.fn(),
  updateEntryAction: vi.fn(),
  deleteEntryAction: vi.fn(),
}));

const t = messages.timeEntries;
const at = (time: string) => new Date(`2026-11-18T${time}+09:00`);
const project = { id: 1, name: "社内ツール", color: "teal", client: null };
const other = { id: 2, name: "A 社サイト改修", color: "blue", client: null };
const archived = { id: 9, name: "旧案件", color: "pink", client: null };
const finished: EntryItemData = {
  id: 5,
  taskName: "資料作成",
  startedAt: at("09:00:00"),
  endedAt: at("10:00:00"),
  project,
};
const running: EntryItemData = {
  id: 6,
  taskName: "打ち合わせ",
  startedAt: at("13:00:00"),
  endedAt: null,
  project: archived,
};

const onClose = vi.fn();

beforeEach(() => {
  onClose.mockReset();
  vi.mocked(updateEntryAction).mockReset().mockResolvedValue({ ok: true });
  vi.mocked(createEntryAction).mockReset();
  vi.mocked(deleteEntryAction).mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const editor = () =>
  screen.getByRole("dialog", { name: t.timeline.editorLabel });
const field = (label: string) =>
  within(editor()).queryByLabelText(label) as HTMLInputElement | null;
/** datetime-local の値を比べやすい形（秒まで）にする */
const time = (value: string) => (value.length === 16 ? `${value}:00` : value);
/** 最後に送った修正 */
const sent = () => {
  const calls = vi.mocked(updateEntryAction).mock.calls;
  const [id, , formData] = calls[calls.length - 1];
  return { id, formData };
};

function editElement(entry: EntryItemData) {
  return (
    <TimelineEntryEditor
      mode="edit"
      entry={entry}
      projects={[project, other]}
      suggestions={[]}
      top={0}
      onClose={onClose}
    />
  );
}

function renderEdit(entry: EntryItemData = finished) {
  return render(editElement(entry));
}

const clickClose = () =>
  fireEvent.click(
    within(editor()).getByRole("button", { name: t.timeline.close }),
  );

describe("修正の入力欄", () => {
  test("今の値を入れて開き、タスク名にフォーカスする。保存・追加のボタンはない", () => {
    renderEdit();

    expect(field(t.taskName)!.value).toBe("資料作成");
    expect(document.activeElement).toBe(field(t.taskName));
    expect(time(field(t.startedAt)!.value)).toBe("2026-11-18T09:00:00");
    expect(time(field(t.endedAt)!.value)).toBe("2026-11-18T10:00:00");
    expect(
      within(editor()).getByRole("button", { name: /社内ツール/ }),
    ).toBeDefined();
    expect(within(editor()).queryByRole("button", { name: "保存" })).toBeNull();
    expect(
      within(editor()).queryByRole("button", { name: t.timeline.create }),
    ).toBeNull();
  });

  test("時刻を変えてフォーカスを外すと、今の値をすべて送る。入力欄は開いたまま", async () => {
    renderEdit();

    fireEvent.change(field(t.endedAt)!, {
      target: { value: "2026-11-18T10:30:00" },
    });
    await act(async () => {
      fireEvent.blur(field(t.endedAt)!);
    });

    const { id, formData } = sent();
    expect(id).toBe(5);
    expect(formData.get("taskName")).toBe("資料作成");
    expect(formData.get("projectId")).toBe("1");
    expect(time(String(formData.get("endedAt")))).toBe("2026-11-18T10:30:00");
    expect(onClose).not.toHaveBeenCalled();
  });

  test("値を変えずにフォーカスを外しても保存しない", () => {
    renderEdit();

    fireEvent.blur(field(t.taskName)!);

    expect(updateEntryAction).not.toHaveBeenCalled();
  });

  test("プロジェクトを選ぶと保存する", async () => {
    renderEdit();

    fireEvent.click(
      within(editor()).getByRole("button", { name: /社内ツール/ }),
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("option", { name: /A 社サイト改修/ }));
    });

    expect(sent().formData.get("projectId")).toBe("2");
  });

  test("誤りがあれば値を残して理由を表示する", async () => {
    vi.mocked(updateEntryAction).mockResolvedValue({
      errors: { endedAt: t.errors.endBeforeStart },
    });
    renderEdit();

    fireEvent.change(field(t.endedAt)!, {
      target: { value: "2026-11-18T08:30:00" },
    });
    await act(async () => {
      fireEvent.blur(field(t.endedAt)!);
    });

    expect(time(field(t.endedAt)!.value)).toBe("2026-11-18T08:30:00");
    expect(within(editor()).getByRole("alert").textContent).toBe(
      t.errors.endBeforeStart,
    );
  });

  test("開始時刻の誤りは、開始時刻を戻すと消える", async () => {
    vi.mocked(updateEntryAction).mockResolvedValue({
      errors: { startedAt: t.errors.startAfterEnd },
    });
    renderEdit();
    fireEvent.change(field(t.startedAt)!, {
      target: { value: "2026-11-18T10:30:00" },
    });
    await act(async () => {
      fireEvent.blur(field(t.startedAt)!);
    });
    expect(within(editor()).getByRole("alert").textContent).toBe(
      t.errors.startAfterEnd,
    );

    fireEvent.change(field(t.startedAt)!, {
      target: { value: "2026-11-18T09:00:00" },
    });
    fireEvent.blur(field(t.startedAt)!);

    expect(within(editor()).queryByRole("alert")).toBeNull();
    expect(updateEntryAction).toHaveBeenCalledOnce();
  });

  test("記録中の記録では終了時刻の欄を出さず、アーカイブしたプロジェクトの名前を出し、終了時刻を送らない", async () => {
    renderEdit(running);

    expect(field(t.taskName)!.value).toBe("打ち合わせ");
    expect(field(t.startedAt)).not.toBeNull();
    expect(field(t.endedAt)).toBeNull();
    expect(
      within(editor()).getByRole("button", { name: /旧案件/ }),
    ).toBeDefined();

    fireEvent.change(field(t.taskName)!, { target: { value: "定例" } });
    await act(async () => {
      fireEvent.blur(field(t.taskName)!);
    });
    expect(sent().formData.has("endedAt")).toBe(false);
  });

  test("「閉じる」では保存していない値を保存してから、フォーカスを戻すよう閉じる", async () => {
    renderEdit();
    fireEvent.change(field(t.taskName)!, { target: { value: "資料レビュー" } });

    await act(async () => clickClose());

    expect(updateEntryAction).toHaveBeenCalledOnce();
    expect(sent().formData.get("taskName")).toBe("資料レビュー");
    expect(onClose).toHaveBeenCalledWith(true);
  });

  test("「閉じる」での保存に誤りがあれば閉じない", async () => {
    vi.mocked(updateEntryAction).mockResolvedValue({
      errors: { taskName: t.errors.taskNameTooLong },
    });
    renderEdit();
    fireEvent.change(field(t.taskName)!, {
      target: { value: "あ".repeat(201) },
    });

    await act(async () => clickClose());

    expect(onClose).not.toHaveBeenCalled();
    expect(within(editor()).getByRole("alert").textContent).toBe(
      t.errors.taskNameTooLong,
    );
  });

  test("値を変えずに「閉じる」と保存せずに閉じる", () => {
    renderEdit();

    clickClose();

    expect(updateEntryAction).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledWith(true);
  });

  test("「その他の操作」のメニューの「削除」で確認してから削除して閉じる", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(deleteEntryAction).mockResolvedValue({ ok: true });
    renderEdit();

    const close = within(editor()).getByRole("button", {
      name: t.timeline.close,
    });
    const more = within(editor()).getByRole("button", { name: t.actions.more });
    // 「その他の操作」は「閉じる」の左隣で、どちらも枠を出さない
    expect(more.closest("div")?.nextElementSibling).toBe(close);
    expect(more.classList.contains("border")).toBe(false);
    expect(close.classList.contains("border")).toBe(false);

    fireEvent.click(more);
    await act(async () => {
      fireEvent.click(screen.getByRole("menuitem", { name: t.actions.delete }));
    });

    expect(window.confirm).toHaveBeenCalledWith(t.confirmDelete);
    expect(deleteEntryAction).toHaveBeenCalledWith(5);
    expect(onClose).toHaveBeenCalledWith(false);
  });

  test("削除の確認で取り消すと削除せず、開いたまま", () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    renderEdit();

    fireEvent.click(
      within(editor()).getByRole("button", { name: t.actions.more }),
    );
    fireEvent.click(screen.getByRole("menuitem", { name: t.actions.delete }));

    expect(deleteEntryAction).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("Enter と Escape", () => {
  test("Enter はフォーカスを入力欄に残したまま確定し、続く Escape で閉じる", async () => {
    renderEdit();
    const input = field(t.taskName)!;
    fireEvent.change(input, { target: { value: "資料レビュー" } });

    await act(async () => {
      fireEvent.keyDown(input, { key: "Enter" });
    });

    expect(sent().formData.get("taskName")).toBe("資料レビュー");
    expect(document.activeElement).toBe(input);

    fireEvent.keyDown(input, { key: "Escape" });
    expect(onClose).toHaveBeenCalledWith(true);
    expect(updateEntryAction).toHaveBeenCalledOnce();
  });

  test("変換中の Enter では確定しない", () => {
    renderEdit();
    const input = field(t.taskName)!;
    fireEvent.change(input, { target: { value: "資料レビュー" } });

    fireEvent.keyDown(input, { key: "Enter", isComposing: true });

    expect(updateEntryAction).not.toHaveBeenCalled();
  });

  test("Escape は変えている値を保存せずに閉じる", () => {
    renderEdit();
    const input = field(t.taskName)!;
    fireEvent.change(input, { target: { value: "資料レビュー" } });

    fireEvent.keyDown(input, { key: "Escape" });

    expect(onClose).toHaveBeenCalledWith(true);
    expect(updateEntryAction).not.toHaveBeenCalled();
  });
});

describe("保存された値への合わせ方", () => {
  test("サーバーが値を変えて保存したら、その値を表示し、閉じるときに送り直さない", async () => {
    const { rerender } = renderEdit({
      ...finished,
      startedAt: new Date("2026-11-19T00:30:00+09:00"),
      endedAt: new Date("2026-11-19T01:00:00+09:00"),
    });
    fireEvent.change(field(t.startedAt)!, {
      target: { value: "2026-11-18T23:30:00" },
    });
    await act(async () => {
      fireEvent.blur(field(t.startedAt)!);
    });
    expect(updateEntryAction).toHaveBeenCalledOnce();

    // サーバーは日の境目で分け、この記録を 0:00:00 から始める
    rerender(
      editElement({
        ...finished,
        startedAt: new Date("2026-11-19T00:00:00+09:00"),
        endedAt: new Date("2026-11-19T01:00:00+09:00"),
      }),
    );

    expect(time(field(t.startedAt)!.value)).toBe("2026-11-19T00:00:00");
    clickClose();
    expect(updateEntryAction).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledWith(true);
  });

  test("保存のあと、新しい値が届く前に閉じても送り直さない", async () => {
    renderEdit();
    fireEvent.change(field(t.taskName)!, { target: { value: "資料レビュー" } });
    await act(async () => {
      fireEvent.blur(field(t.taskName)!);
    });

    await act(async () => clickClose());

    expect(updateEntryAction).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledWith(true);
  });

  test("保存中に閉じると、保存の結果を待ってから閉じる。誤りなら閉じない", async () => {
    let finish!: (state: { errors: { taskName: string } }) => void;
    vi.mocked(updateEntryAction).mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    renderEdit();
    fireEvent.change(field(t.taskName)!, {
      target: { value: "あ".repeat(201) },
    });
    fireEvent.keyDown(field(t.taskName)!, { key: "Enter" });

    clickClose();
    expect(onClose).not.toHaveBeenCalled();

    await act(async () =>
      finish({ errors: { taskName: t.errors.taskNameTooLong } }),
    );

    expect(onClose).not.toHaveBeenCalled();
    expect(updateEntryAction).toHaveBeenCalledOnce();
    expect(within(editor()).getByRole("alert").textContent).toBe(
      t.errors.taskNameTooLong,
    );
  });

  test("開いたまま記録中の記録が終わったら、終了時刻の欄に終了時刻を入れて出す", () => {
    const { rerender } = renderEdit(running);
    expect(field(t.endedAt)).toBeNull();

    rerender(editElement({ ...running, endedAt: at("14:00:00") }));

    expect(time(field(t.endedAt)!.value)).toBe("2026-11-18T14:00:00");
    fireEvent.blur(field(t.endedAt)!);
    expect(updateEntryAction).not.toHaveBeenCalled();
  });
});

describe("追加の入力欄", () => {
  const range = { startedAt: at("10:30:00"), endedAt: at("11:00:00") };

  function renderCreate() {
    render(
      <TimelineEntryEditor
        mode="create"
        range={range}
        projects={[project, other]}
        suggestions={["打ち合わせ", "資料作成"]}
        top={0}
        onClose={onClose}
      />,
    );
  }

  test("入力した内容を送り、保存できたら閉じる", async () => {
    vi.mocked(createEntryAction).mockResolvedValue({ ok: true });
    renderCreate();

    fireEvent.change(field(t.taskName)!, { target: { value: "打ち合わせ" } });
    fireEvent.click(screen.getByRole("button", { name: /プロジェクト/ }));
    fireEvent.click(screen.getByRole("option", { name: /社内ツール/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: t.timeline.create }));
    });

    const formData = vi.mocked(createEntryAction).mock.calls[0][1];
    expect(formData.get("taskName")).toBe("打ち合わせ");
    expect(formData.get("projectId")).toBe("1");
    expect(time(String(formData.get("startedAt")))).toBe("2026-11-18T10:30:00");
    expect(time(String(formData.get("endedAt")))).toBe("2026-11-18T11:00:00");
    expect(onClose).toHaveBeenCalledWith(false);
  });

  test("選んだプロジェクトが選択肢から消えたら「プロジェクトなし」と表示し、空の projectId を送る", async () => {
    vi.mocked(createEntryAction).mockResolvedValue({ ok: true });
    const element = (projects: (typeof project)[]) => (
      <TimelineEntryEditor
        mode="create"
        range={range}
        projects={projects}
        suggestions={[]}
        top={0}
        onClose={onClose}
      />
    );
    const { rerender } = render(element([project, other]));
    fireEvent.click(screen.getByRole("button", { name: /プロジェクト/ }));
    fireEvent.click(screen.getByRole("option", { name: /社内ツール/ }));

    // 別のタブで「社内ツール」をアーカイブして、選択肢が新しくなった
    rerender(element([other]));
    expect(
      within(editor()).getByRole("button", { name: /プロジェクトなし/ }),
    ).toBeDefined();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: t.timeline.create }));
    });

    const formData = vi.mocked(createEntryAction).mock.calls[0][1];
    expect(formData.get("projectId")).toBe("");
  });

  test("入力に誤りがあれば、値を残して理由を表示する", async () => {
    vi.mocked(createEntryAction).mockResolvedValue({
      errors: { endedAt: t.errors.endBeforeStart },
    });
    renderCreate();

    fireEvent.change(field(t.taskName)!, { target: { value: "打ち合わせ" } });
    fireEvent.change(field(t.endedAt)!, {
      target: { value: "2026-11-18T10:00:00" },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: t.timeline.create }));
    });

    expect(onClose).not.toHaveBeenCalled();
    expect(field(t.taskName)!.value).toBe("打ち合わせ");
    expect(time(field(t.endedAt)!.value)).toBe("2026-11-18T10:00:00");
    expect(within(editor()).getByRole("alert").textContent).toBe(
      t.errors.endBeforeStart,
    );
  });

  test("タスク名の入力候補を示す", () => {
    renderCreate();

    const listId = field(t.taskName)!.getAttribute("list");
    const options = document
      .getElementById(listId!)
      ?.querySelectorAll("option");
    expect([...(options ?? [])].map((o) => o.value)).toEqual([
      "打ち合わせ",
      "資料作成",
    ]);
  });

  test("「その他の操作」はなく、「追加」は文字のボタン", () => {
    renderCreate();

    expect(
      within(editor()).queryByRole("button", { name: t.actions.more }),
    ).toBeNull();
    expect(
      within(editor()).getByRole("button", { name: t.timeline.create })
        .textContent,
    ).toBe("追加");
  });

  test("Escape・「閉じる」では保存せずに閉じる", () => {
    renderCreate();
    fireEvent.change(field(t.taskName)!, { target: { value: "打ち合わせ" } });

    fireEvent.keyDown(field(t.taskName)!, { key: "Escape" });
    clickClose();

    expect(onClose).toHaveBeenNthCalledWith(1, true);
    expect(onClose).toHaveBeenNthCalledWith(2, true);
    expect(createEntryAction).not.toHaveBeenCalled();
  });
});
