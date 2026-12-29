import type { Page } from "@playwright/test";
import { expect, newFw, SAMPLE, savedFw, test } from "./support/app";

const card = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
/** Start a wire rope sling on a new FW and open the size or construction list. */
async function openPicker(page: Page, name: string) {
  await newFw(page, "12/3301", "Made-up Marine");
  await page.getByRole("button", { name: /^Guided/ }).click();
  await page.getByRole("button", { name: "1 leg" }).click();
  await page.getByRole("button", { name: /Wire rope/ }).click();
  await page.getByRole("combobox", { name, exact: true }).click();
  await expect(page.getByRole("option").first()).toBeVisible();
}

test("an added size is kept, logged, and offered when drawing; one already there is refused", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Part lists" }).click();
  const sizes = card(page, "Wire rope sizes (galv)");
  const add = async (v: string) => {
    await sizes.getByLabel("Add to Wire rope sizes (galv)").fill(v);
    await sizes.getByRole("button", { name: "Add", exact: true }).click();
  };
  await add("30mm");
  await expect(sizes.getByText("30mm", { exact: true })).toBeVisible();
  await add("16");
  await expect(sizes.getByRole("alert")).toHaveText('"16mm" is already on this list.');

  await page.reload();
  await expect(sizes.getByText("30mm", { exact: true })).toBeVisible();
  await expect(card(page, "Change log").getByRole("row")).toHaveCount(2); // the headings and the one change made
  await expect(card(page, "Change log")).toContainText('Added "30mm" to Wire rope sizes (galv)');
  await openPicker(page, "Size");
  await expect(page.getByRole("option", { name: "30mm", exact: true })).toHaveCount(1);
});

test("a renamed entry shows its new name when drawing", async ({ page }) => {
  await page.goto("/parts");
  const cons = card(page, "Wire rope constructions");
  await cons.getByRole("button", { name: "Rename 6x19 FC" }).click();
  await cons.getByLabel("New name for 6x19 FC").fill("6x19 FC Made-up");
  await cons.getByRole("button", { name: "Save" }).click();
  await expect(cons.getByText("6x19 FC Made-up")).toBeVisible();
  await openPicker(page, "Construction");
  await expect(page.getByRole("option", { name: "6x19 FC Made-up", exact: true })).toHaveCount(1);
  await expect(page.getByRole("option", { name: "6x19 FC", exact: true })).toHaveCount(0);
});

test("a hidden entry is no longer offered, and a saved FW that uses it doesn't change", async ({ page, request }) => {
  const before = await savedFw(request, SAMPLE.singmar); // its rope is 6x24 FC
  await page.goto(`/fw/${SAMPLE.singmar}`);
  const row = page.getByRole("region", { name: "Materials" }).getByRole("row").first();
  await expect(row).toContainText("6x24 FC");
  const text = await row.innerText();

  await page.goto("/parts");
  const cons = card(page, "Wire rope constructions");
  await cons.getByRole("button", { name: "Hide 6x24 FC" }).click();
  await expect(cons.getByRole("button", { name: "Show 6x24 FC" })).toBeVisible();

  await page.goto(`/fw/${SAMPLE.singmar}`);
  await expect(row).toContainText("6x24 FC");
  expect(await row.innerText()).toBe(text);
  expect(await savedFw(request, SAMPLE.singmar)).toEqual(before);
  await openPicker(page, "Construction");
  await expect(page.getByRole("option", { name: "6x36 IWRC", exact: true })).toHaveCount(1);
  await expect(page.getByRole("option", { name: "6x24 FC", exact: true })).toHaveCount(0);
});
