import type { Page } from "@playwright/test";
import { createFw, drawing, expect, materials, newFw, NEXT_ID, pick, savedFw, test } from "./support/app";

const next = (page: Page) => page.getByRole("button", { name: /^Next/ }).click();
const question = (page: Page, name: string) => expect(page.getByRole("heading", { name })).toBeVisible();

test("a 1-leg wire rope sling is drawn, saved and reopened with the same drawing and materials", async ({ page, request }) => {
  await newFw(page, "12/3101", "Made-up Marine");
  await page.getByRole("button", { name: /^Guided/ }).click();
  await page.getByRole("button", { name: "1 leg" }).click();
  await page.getByRole("button", { name: /Wire rope/ }).click();
  await pick(page, "Size", "20mm");
  await next(page);
  await question(page, "What's on the top end?");
  await next(page);
  await question(page, "What's on the bottom end?");
  await next(page);
  await question(page, "Anything fitted to the bottom end?");
  await next(page);
  await page.getByLabel("Finished length in metres").fill("4");
  await next(page);
  await page.getByLabel("Quantity", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Finish drawing" }).click();

  const list = [/^Wire rope, 20mm thick \(6x24 FC galv\).*8 m total$/, /^Thimble 20mm \(JIS\)\s*4$/, /^Ferrule 20mm aluminium\s*4$/];
  await expect(materials(page)).toHaveText(list);
  await createFw(page);
  await page.reload();
  await expect(materials(page)).toHaveText(list);
  await expect(drawing(page)).toContainText("4 mtr");
  const [sling] = (await savedFw(request, NEXT_ID)).data.slings;
  expect(sling).toMatchObject({ quantity: "2 lengths", drawing: { source: "guided", finished: true } });
});

test("a 4-leg chain sling with different hooks per leg is drawn, saved and reopened", async ({ page, request }) => {
  await newFw(page, "12/3102", "Made-up Marine");
  await page.getByRole("button", { name: /^Guided/ }).click();
  await page.getByRole("button", { name: "4 legs" }).click();
  await page.getByRole("button", { name: /Chain/ }).click();
  await question(page, "Chain size");
  await pick(page, "Size", "16mm");
  await next(page);
  await question(page, "What joins the legs at the top?");
  await pick(page, "Masterlink assembly size", "38mm");
  await next(page);
  await question(page, "What joins each chain leg to the masterlink assembly?");
  await next(page);
  await question(page, "Shortening clutch?");
  await next(page);
  await question(page, "What's on the bottom of each leg?");
  await page.getByRole("button", { name: "Different per leg" }).click();
  for (const leg of [1, 2]) await pick(page, `Leg ${leg} type`, "Clevis grab hook");
  for (const leg of [3, 4]) await pick(page, `Leg ${leg} type`, "Safety clevis Bk hook");
  await next(page);
  await page.getByLabel("Finished length in metres").fill("6");
  await next(page);
  await page.getByLabel("Quantity", { exact: true }).fill("1");
  await page.getByRole("button", { name: "Finish drawing" }).click();

  const list = [
    /^Chain, 16mm thick \(alloy\).*24 m total$/, /^Masterlink assembly 38mm\s*1$/, /^Hammerlock 16mm\s*4$/,
    /^Clevis grab hook 16mm\s*2$/, /^Safety clevis Bk hook 16mm\s*2$/,
  ];
  await expect(materials(page)).toHaveText(list);
  await createFw(page);
  await page.reload();
  await expect(materials(page)).toHaveText(list);
  expect((await savedFw(request, NEXT_ID)).data.slings[0]!.drawing!.graph.legs.map((l) => l.length)).toEqual([6, 6, 6, 6]);
});

test("changing an answer on a saved sling redraws it, and the change is saved", async ({ page, request }) => {
  await page.goto("/fw/1");
  await page.getByRole("button", { name: "Change answers" }).click();
  await page.getByRole("button", { name: /^Step \d: Length/ }).click();
  await page.getByLabel("Finished length in metres").fill("5.5");
  await page.getByRole("button", { name: /^Step \d: Quantity/ }).click();
  await page.getByRole("button", { name: "Finish drawing" }).click();
  await expect(materials(page).first()).toContainText("11 m total");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved as version 2")).toBeVisible();
  await page.reload();
  await expect(drawing(page)).toContainText("5.5 mtr");
  expect((await savedFw(request, 1)).data.slings[0]!.drawing!.graph.legs[0]!.length).toBe(5.5);
});
