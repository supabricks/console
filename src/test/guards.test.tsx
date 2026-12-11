import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, test } from "vitest";
import { storageLeft, takeReported } from "./guards";

function Counter() {
  const [count, setCount] = useState(0);
  return (
    <button type="button" onClick={() => setCount(count + 1)}>
      Clicked {count} times
    </button>
  );
}

test("a component renders, and responds to a click", async () => {
  render(<Counter />);
  await userEvent.click(screen.getByRole("button"));
  expect(screen.getByRole("button")).toHaveTextContent("Clicked 1 times");
});

test("the page is empty again after the previous test", () => {
  expect(document.body).toBeEmptyDOMElement();
});

test("storage left behind is found", () => {
  expect(storageLeft()).toEqual([]);
  window.localStorage.setItem("theme", "dark");
  window.sessionStorage.setItem("draft", "1");
  expect(storageLeft()).toEqual(["localStorage: theme", "sessionStorage: draft"]);
  window.localStorage.clear();
  window.sessionStorage.clear();
});

test("a warning or an error on the console is recorded, not printed", () => {
  // oxlint-disable-next-line no-console
  console.error("Each child in a list should have a unique key", 1);
  // oxlint-disable-next-line no-console
  console.warn("deprecated");
  expect(takeReported()).toEqual([
    "console.error: Each child in a list should have a unique key 1",
    "console.warn: deprecated",
  ]);
  expect(takeReported()).toEqual([]);
});

test("React's own warnings are recorded", () => {
  // oxlint-disable-next-line react/jsx-key
  const items = ["a", "a"].map((item) => <li>{item}</li>);
  render(<ul>{items}</ul>);
  const reported = takeReported();
  expect(reported).toHaveLength(1);
  expect(reported[0]).toContain('unique "key" prop');
});
