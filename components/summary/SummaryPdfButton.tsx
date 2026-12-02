"use client";

import { FileDown } from "lucide-react";
import { useEffect } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { messages } from "@/lib/messages";

const t = messages.summary;

/**
 * 集計を PDF に出力するボタン。ブラウザの印刷ダイアログを開き、「PDF に保存」で保存してもらう。
 * 保存の既定のファイル名にはタブのタイトルが使われるので、印刷のあいだだけ期間の分かるタイトルにする。
 * ボタンを使わずにブラウザのメニューや ⌘P で印刷したときも同じにするため、タイトルは印刷の前後のイベントで変える
 * （ボタンは期間の入力に誤りがないときだけ描かれるので、誤りがあるときは変えない）
 */
export function SummaryPdfButton({
  heading,
}: {
  /** 期間の見出し（例: 「2026年11月」） */
  heading: string;
}) {
  useEffect(() => {
    let originalTitle: string | null = null;
    const onBeforePrint = () => {
      originalTitle ??= document.title;
      document.title = t.pdfTitle(heading);
    };
    const onAfterPrint = () => {
      if (originalTitle === null) return;
      document.title = originalTitle;
      originalTitle = null;
    };
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", onAfterPrint);
    return () => {
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", onAfterPrint);
    };
  }, [heading]);

  // タイトルは beforeprint で変わる（window.print() は印刷ダイアログを開く前に beforeprint を送る）
  const print = () => window.print();

  return (
    <IconButton
      icon={FileDown}
      label={t.pdf}
      onClick={print}
      className="print:hidden"
    />
  );
}
