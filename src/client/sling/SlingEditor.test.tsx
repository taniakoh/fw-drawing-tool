// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { SlingDraft } from "../../shared/fw";
import { SlingEditor } from "./SlingEditor";

function Harness() {
  const [sling, setSling] = useState<SlingDraft>({ description: "", quantity: "" });
  return <SlingEditor label="Sling A" sling={sling} onChange={setSling} />;
}

afterEach(cleanup);

describe("Guided drawing of a 1-leg wire sling", () => {
  it("walks the questions and ends with the tag stamps and materials for Singmar", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(screen.getByRole("button", { name: /Guided/ }));
    // nothing answered yet, so nothing stamped
    expect(screen.queryByRole("list", { name: "Sling A so far" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "1 leg" }));
    await user.click(screen.getByRole("button", { name: /Wire rope/ }));
    await user.selectOptions(screen.getByLabelText("Size"), "20");
    await user.click(screen.getByRole("button", { name: "Next" }));
    // thimble eyes at both ends are already chosen; keep them
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.type(screen.getByLabelText("Finished length in metres"), "4");
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.type(screen.getByLabelText("Quantity"), "2");
    await user.click(screen.getByRole("button", { name: "Finish drawing" }));

    const tag = screen.getByRole("region", { name: "Sling A" });
    expect(within(tag).getByText("Wire")).toBeTruthy();
    expect(within(tag).getByText("Drawn")).toBeTruthy();
    const stamps = within(tag).getByRole("list", { name: "Sling A so far" });
    expect(within(stamps).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["20mm 6x24 FC", "1 leg", "4 m", "Qty 2 lengths"]);

    const rows = within(screen.getByRole("region", { name: "Materials" })).getAllByRole("row").map((r) => r.textContent);
    expect(rows).toEqual([
      "Wire rope 20mm 6x24 FC galv1 × 4 m, × 28 m finished",
      "Thimble 20mm (JIS)4",
      "Ferrule 20mm aluminium4",
    ]);
  });
});
