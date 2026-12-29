import type { Locator, Page } from "@playwright/test";
import { createFw, drawing, expect, materials, newFw, NEXT_ID, pick, SAMPLE, save, savedFw, test } from "./support/app";

const centre = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
/** Press on a part with the mouse, move it in small steps as a hand does, and let go. */
async function drag(page: Page, part: Locator, dx: number, dy: number) {
  const from = await centre(part);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 12 });
  await page.mouse.up();
}
const legLine = (page: Page, leg: number) => drawing(page).locator(".pd-hit--line").nth(leg - 1);
const undo = (page: Page) => page.getByRole("button", { name: "Undo" });

/** Sample FW-4's 4-leg wire rope sling, opened in Custom, with how it was saved. */
async function openAltech(page: Page, request: Parameters<typeof savedFw>[0]) {
  const before = (await savedFw(request, SAMPLE.altech)).data.slings[0]!.drawing!.graph;
  await page.goto(`/fw/${SAMPLE.altech}`);
  await page.getByRole("region", { name: "Sling A" }).getByRole("button", { name: "Edit in Custom" }).click();
  await expect(page.getByRole("group", { name: "Drawing tools" })).toBeVisible();
  return before;
}
const graphNow = async (request: Parameters<typeof savedFw>[0], id: number) => (await savedFw(request, id)).data.slings[0]!.drawing!.graph;

test("a sling is drawn by placing parts with the mouse, then saved and reopened", async ({ page, request }) => {
  await newFw(page, "12/3201", "Made-up Marine");
  await page.getByRole("button", { name: /Custom/ }).click();
  const parts = page.getByRole("navigation", { name: "Sling A parts" });
  const details = page.getByRole("complementary", { name: "Details" });

  // dragged from the parts list onto the drawing
  const at = await centre(drawing(page));
  const link = await centre(parts.getByRole("button", { name: "Masterlink", exact: true }));
  await page.mouse.move(link.x, link.y);
  await page.mouse.down();
  await page.mouse.move(at.x, at.y - 120, { steps: 12 });
  await page.mouse.up();
  await expect(details.getByRole("heading", { name: "Masterlink" })).toBeVisible();
  await pick(page, "Size", "25B7");

  // legs from the keyboard hang on the masterlink
  for (const leg of [1, 2]) {
    await parts.getByRole("button", { name: "Wire rope" }).press("Enter");
    await expect(details.getByRole("heading", { name: `Leg ${leg}` })).toBeVisible();
  }
  await details.getByLabel("Finished length (m)").fill("3");
  await pick(page, "Size", "16mm");
  await details.getByRole("button", { name: "Use this rope for all legs" }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(materials(page).first()).toContainText("Wire rope, 16mm thick");

  await createFw(page);
  await page.reload();
  await expect(materials(page).filter({ hasText: "Masterlink 25B7" })).toHaveCount(1);
  const g = await graphNow(request, NEXT_ID);
  expect(g.nodes).toMatchObject([{ kind: "masterlink", size: "25B7" }]);
  expect(g.legs.map((l) => [l.rope.size, l.length, "node" in l.a])).toEqual([[16, 3, true], [16, 3, true]]);
});

test("dragging a leg swings it without changing a length, as one step to undo, and the move is saved", async ({ page, request }) => {
  const before = await openAltech(page, request);
  await expect(undo(page)).toBeDisabled();
  await drag(page, legLine(page, 4), 60, 8);
  await expect(undo(page)).toBeEnabled();
  await undo(page).click();
  await expect(undo(page)).toBeDisabled();

  await drag(page, legLine(page, 4), 60, 8);
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await save(page, 2);
  const after = await graphNow(request, SAMPLE.altech);
  const x = (g: typeof after) => (g.legs[3]!.b as { x: number }).x;
  expect(x(after)).toBeGreaterThan(x(before));
  expect(after.legs.map((l) => l.length)).toEqual([2, 2, 2, 2]);
  expect(after.legs.slice(0, 3)).toEqual(before.legs.slice(0, 3));
});

test("a length changes by dragging its arrow, and by typing on the drawing", async ({ page, request }) => {
  await openAltech(page, request);
  const arrow = page.getByRole("slider", { name: /^Leg 1 length|^Every leg's length/ });
  await drag(page, arrow, 0, -40);
  expect(Number(await arrow.getAttribute("aria-valuenow"))).toBeLessThan(2);

  await drawing(page).getByRole("button", { name: /type a length$/ }).first().click();
  await page.getByRole("textbox", { name: /, metres$/ }).fill("3.2");
  await page.keyboard.press("Enter");
  await expect(arrow).toHaveAttribute("aria-valuenow", "3.2");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await save(page, 2);
  expect((await graphNow(request, SAMPLE.altech)).legs.map((l) => l.length)).toContain(3.2);
});

test("zooming changes the view and nothing in the drawing", async ({ page, request }) => {
  await openAltech(page, request);
  const width = async () => (await legLine(page, 1).boundingBox())!.height;
  const start = await width();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(width).toBeGreaterThan(start * 1.1);
  await page.getByRole("button", { name: "Zoom out" }).click();
  await expect.poll(async () => Math.abs(await width() - start)).toBeLessThan(2);
  await expect(undo(page)).toBeDisabled();
});
