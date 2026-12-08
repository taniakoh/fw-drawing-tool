// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useScreenEscape } from "./escape";

function Screen({ onEscape, enabled, claimedBy, usesEsc }: {
  onEscape: () => void; enabled?: boolean; claimedBy?: (t: Element | null) => boolean; usesEsc?: boolean;
}) {
  useScreenEscape(onEscape, { enabled, claimedBy });
  // something inside that marks Esc as used, like Custom letting go of a part
  useEffect(() => {
    if (!usesEsc) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") e.preventDefault(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [usesEsc]);
  return (
    <>
      <button type="button">Plain</button>
      {/* a part list's field while its list is open */}
      <input aria-label="Size" role="combobox" aria-expanded="true" />
    </>
  );
}

afterEach(cleanup);

describe("Esc for a whole screen", () => {
  it("acts when nothing else uses the key", async () => {
    const user = userEvent.setup();
    const onEscape = vi.fn();
    render(<Screen onEscape={onEscape} />);
    screen.getByRole("button", { name: "Plain" }).focus();
    await user.keyboard("{Escape}");
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it("leaves Esc to an open list", async () => {
    const user = userEvent.setup();
    const onEscape = vi.fn();
    render(<Screen onEscape={onEscape} />);
    screen.getByRole("combobox", { name: "Size" }).focus();
    await user.keyboard("{Escape}");
    expect(onEscape).not.toHaveBeenCalled();
  });

  it("leaves Esc to anything that marks it as used", async () => {
    const user = userEvent.setup();
    const onEscape = vi.fn();
    render(<Screen onEscape={onEscape} usesEsc />);
    screen.getByRole("button", { name: "Plain" }).focus();
    await user.keyboard("{Escape}");
    expect(onEscape).not.toHaveBeenCalled();
  });

  it("leaves Esc to whatever the screen names as using it, and does nothing while turned off", async () => {
    const user = userEvent.setup();
    const onEscape = vi.fn();
    const { rerender } = render(<Screen onEscape={onEscape} claimedBy={(t) => t?.tagName === "BUTTON"} />);
    screen.getByRole("button", { name: "Plain" }).focus();
    await user.keyboard("{Escape}");
    expect(onEscape).not.toHaveBeenCalled();

    rerender(<Screen onEscape={onEscape} enabled={false} />);
    await user.keyboard("{Escape}");
    expect(onEscape).not.toHaveBeenCalled();
  });
});
