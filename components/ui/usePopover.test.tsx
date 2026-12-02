import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { nextIndex, usePopover } from "./usePopover";

function Popover() {
  const { open, setOpen, rootRef, triggerRef, rootProps } = usePopover();
  return (
    <div>
      <button type="button">外側</button>
      <div ref={rootRef} {...rootProps}>
        <button ref={triggerRef} type="button" onClick={() => setOpen(!open)}>
          開く
        </button>
        {open && (
          <div role="listbox">
            <button type="button">中の項目</button>
          </div>
        )}
      </div>
    </div>
  );
}

const trigger = () => screen.getByRole("button", { name: "開く" });
const listbox = () => screen.queryByRole("listbox");

describe("usePopover", () => {
  test("ボタンで開閉する", () => {
    render(<Popover />);

    fireEvent.click(trigger());
    expect(listbox()).not.toBeNull();
    fireEvent.click(trigger());
    expect(listbox()).toBeNull();
  });

  test("外側を押すと閉じ、中を押しても閉じない", () => {
    render(<Popover />);
    fireEvent.click(trigger());

    fireEvent.pointerDown(screen.getByRole("button", { name: "中の項目" }));
    expect(listbox()).not.toBeNull();

    fireEvent.pointerDown(screen.getByRole("button", { name: "外側" }));
    expect(listbox()).toBeNull();
  });

  test("フォーカスが外へ出ると閉じ、中で移っても閉じない", () => {
    render(<Popover />);
    fireEvent.click(trigger());
    const inner = screen.getByRole("button", { name: "中の項目" });

    fireEvent.blur(trigger(), { relatedTarget: inner });
    expect(listbox()).not.toBeNull();

    fireEvent.blur(inner, {
      relatedTarget: screen.getByRole("button", { name: "外側" }),
    });
    expect(listbox()).toBeNull();
  });

  test("Escape で閉じてボタンにフォーカスを戻す", () => {
    render(<Popover />);
    fireEvent.click(trigger());
    const inner = screen.getByRole("button", { name: "中の項目" });
    inner.focus();

    fireEvent.keyDown(inner, { key: "Escape" });

    expect(listbox()).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });
});

describe("nextIndex", () => {
  test.each([
    ["ArrowDown", 0, 1],
    ["ArrowDown", 2, 0],
    ["ArrowUp", 0, 2],
    ["Home", 2, 0],
    ["End", 0, 2],
  ])("%s で %i から %i に移る（3 項目）", (key, current, expected) => {
    expect(nextIndex(key, current, 3)).toBe(expected);
  });

  test("対象のキーでなければ undefined", () => {
    expect(nextIndex("Enter", 0, 3)).toBeUndefined();
  });
});
