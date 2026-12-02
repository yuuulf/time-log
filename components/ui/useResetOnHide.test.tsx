import { Activity, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { useResetOnHide } from "./useResetOnHide";

function Counter() {
  const [count, setCount] = useState(0);
  return (
    <button type="button" onClick={() => setCount(count + 1)}>
      {count}
    </button>
  );
}

function Reset() {
  const key = useResetOnHide();
  return <Counter key={key} />;
}

test("Activity で隠してから表示し直すと、key を渡した部品の state が最初に戻る", () => {
  const { rerender } = render(
    <Activity mode="visible">
      <Reset />
    </Activity>,
  );
  fireEvent.click(screen.getByRole("button"));
  expect(screen.getByRole("button").textContent).toBe("1");

  rerender(
    <Activity mode="hidden">
      <Reset />
    </Activity>,
  );
  rerender(
    <Activity mode="visible">
      <Reset />
    </Activity>,
  );

  expect(screen.getByRole("button").textContent).toBe("0");
});

test("表示したままなら state を保つ", () => {
  const { rerender } = render(<Reset />);
  fireEvent.click(screen.getByRole("button"));

  rerender(<Reset />);

  expect(screen.getByRole("button").textContent).toBe("1");
});
