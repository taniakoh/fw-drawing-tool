// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { SlingDraft } from "../../shared/fw";
import { SlingEditor } from "./SlingEditor";

function Harness({ description = "" }: { description?: string }) {
  const [sling, setSling] = useState<SlingDraft>({ description, quantity: "" });
  return (
    <SlingEditor label="Sling A" sling={sling} onChange={setSling}>
      <output aria-label="Description">{sling.description}</output>
    </SlingEditor>
  );
}

async function drawSingmar(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /Guided/ }));
  await user.click(screen.getByRole("button", { name: "1 leg" }));
  await user.click(screen.getByRole("button", { name: /Wire rope/ }));
  await user.selectOptions(screen.getByLabelText("Size"), "20");
  await user.click(screen.getByRole("button", { name: "Next" }));
  await user.click(screen.getByRole("button", { name: "Next" }));
  await user.type(screen.getByLabelText("Finished length in metres"), "4");
  await user.click(screen.getByRole("button", { name: "Next" }));
  await user.type(screen.getByLabelText("Quantity"), "2");
  await user.click(screen.getByRole("button", { name: "Finish drawing" }));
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

  it("puts the drawing and materials on the printed FW only once the drawing is finished", async () => {
    const user = userEvent.setup();
    const { container } = render(<Harness />);
    await user.click(screen.getByRole("button", { name: /Guided/ }));
    expect(container.querySelector(".sling-print__drawing")).toBeNull();
    expect(screen.queryByRole("region", { name: "Printed materials" })).toBeNull();
    cleanup();

    render(<Harness />);
    await drawSingmar(user);
    expect(document.querySelector(".paper-only.sling-print__drawing svg")).not.toBeNull();
    const printed = screen.getByRole("region", { name: "Printed materials" });
    expect(printed.closest(".paper-only")).not.toBeNull();
    expect(within(printed).getAllByRole("row")).toHaveLength(3);
  });

  it("fills an empty description from the answers when finished", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await drawSingmar(user);
    expect(screen.getByLabelText("Description").textContent).toBe("20mm (6x24 FC) galv, thimble eye both ends, 4 mtr");
  });

  it("keeps a description staff already wrote", async () => {
    const user = userEvent.setup();
    render(<Harness description="Rush job, see Terrence" />);
    await drawSingmar(user);
    expect(screen.getByLabelText("Description").textContent).toBe("Rush job, see Terrence");
  });
});
