import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { SummaryPdfButton } from "./SummaryPdfButton";

afterEach(() => {
  vi.restoreAllMocks();
  document.title = "";
});

test("「PDF 出力」の名前で読み上げられ、ポインタを合わせたときの説明にも名前が出る", () => {
  render(<SummaryPdfButton heading="2026年11月" />);

  const button = screen.getByRole("button", { name: "PDF 出力" });
  expect(button.getAttribute("title")).toBe("PDF 出力");
});

test("押すと、タブのタイトルを期間の分かるものにして印刷ダイアログを開き、印刷が終わったら戻す", () => {
  document.title = "TimeLog";
  let titleWhilePrinting = "";
  // ブラウザと同じく、印刷ダイアログを開く前に beforeprint を送る
  const print = vi.spyOn(window, "print").mockImplementation(() => {
    window.dispatchEvent(new Event("beforeprint"));
    titleWhilePrinting = document.title;
  });
  render(<SummaryPdfButton heading="2026年11月" />);

  fireEvent.click(screen.getByRole("button", { name: "PDF 出力" }));

  expect(print).toHaveBeenCalledOnce();
  expect(titleWhilePrinting).toBe("集計 2026年11月");
  // 印刷ダイアログを閉じるまでは、保存のファイル名に使うタイトルのまま
  expect(document.title).toBe("集計 2026年11月");

  window.dispatchEvent(new Event("afterprint"));

  expect(document.title).toBe("TimeLog");
});

test("ボタンを使わずにブラウザから印刷しても、期間の分かるタイトルにして、終わったら戻す", () => {
  document.title = "TimeLog";
  render(<SummaryPdfButton heading="2026年11月" />);

  window.dispatchEvent(new Event("beforeprint"));
  expect(document.title).toBe("集計 2026年11月");

  window.dispatchEvent(new Event("afterprint"));
  expect(document.title).toBe("TimeLog");
});

test("ボタンが外れたあと（期間の入力の誤りなど）は、印刷してもタイトルを変えない", () => {
  document.title = "TimeLog";
  const { unmount } = render(<SummaryPdfButton heading="2026年11月" />);
  unmount();

  window.dispatchEvent(new Event("beforeprint"));

  expect(document.title).toBe("TimeLog");
});
