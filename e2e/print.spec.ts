import type { Page } from "@playwright/test";
import { expect, SAMPLE, savedFw, setCustomer, test } from "./support/app";

/** The page sizes in a PDF, in points, one per page. */
function pagesOf(pdf: Buffer) {
  const text = pdf.toString("latin1");
  return (text.match(/\/Type\s*\/Page(?!s)[\s\S]*?>>\s*endobj/g) ?? []).map((p) => {
    const box = /\/MediaBox\s*\[([^\]]+)\]/.exec(p)![1]!.trim().split(/\s+/).map(Number);
    return [Math.round(box[2]!), Math.round(box[3]!)];
  });
}
/** Print as the browser does: this fires the page's own before/after print, and takes the paper size from its CSS. */
const print = (page: Page) => page.pdf({ preferCSSPageSize: true });

for (const [what, id, slings] of [
  ["one sling", SAMPLE.singmar, 1], ["two slings", SAMPLE.altech, 2], ["four slings", SAMPLE.fourSlings, 4],
] as const) {
  test(`an FW with ${what} prints on one A4 page with nothing cut off`, async ({ page }) => {
    await page.goto(`/fw/${id}`);
    await expect(page.getByRole("button", { name: "Print", exact: true })).toBeEnabled();
    expect(pagesOf(await print(page))).toEqual([[595, 842]]); // A4 in points

    // The sheet hides what doesn't fit, so one page alone doesn't prove it: measure the sheet as laid out for paper.
    await page.emulateMedia({ media: "print" });
    await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    const sheet = page.locator(".fw-print");
    await expect(sheet).toBeVisible();
    await expect(sheet.locator(".fw-print__sling")).toHaveCount(slings);
    await expect(sheet.locator(".pd-svg")).toHaveCount(slings);
    await expect(page.locator(".fw-bar")).toBeHidden();
    await expect(page.locator(".sling-strip")).toBeHidden();
    const cutOff = () => sheet.evaluate((el) => {
      const inside = (a: DOMRect, b: DOMRect) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
      const bad: string[] = [];
      for (const part of el.children) if (!inside(part.getBoundingClientRect(), el.getBoundingClientRect())) bad.push(`off the page: ${part.className}`);
      for (const box of el.querySelectorAll(".fw-print__sling, .fw-print__foot > div")) {
        if (box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1) bad.push(`too big for its box: ${box.textContent}`);
      }
      for (const svg of el.querySelectorAll(".pd-svg")) {
        const frame = svg.getBoundingClientRect();
        if (frame.width < 50 || frame.height < 50) bad.push("a drawing with no room");
        for (const t of svg.querySelectorAll("text")) if (!inside(t.getBoundingClientRect(), frame)) bad.push(`label outside its drawing: ${t.textContent}`);
      }
      return bad;
    });
    await expect.poll(cutOff).toEqual([]);
  });
}

test("Print opens the browser's print, and the printed version is recorded in the history", async ({ page, request }) => {
  // the print dialog itself can't be driven, so only note that it was asked for
  await page.addInitScript(() => { window.print = () => { document.documentElement.dataset.asked = "yes"; }; });
  await page.goto(`/fw/${SAMPLE.singmar}`);
  await page.getByRole("button", { name: "Print", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-asked", "yes");
  expect((await savedFw(request, SAMPLE.singmar)).versions[0]!.printedAt).toBeUndefined();

  await print(page);
  await expect.poll(async () => (await savedFw(request, SAMPLE.singmar)).versions[0]!.printedAt).toBeTruthy();
  await page.getByRole("button", { name: "Version history" }).click();
  await expect(page.getByRole("dialog", { name: "Version history" })).toContainText("Printed");
  await page.keyboard.press("Escape");

  // changing it afterwards says the paper is out of date, and Print waits for Save
  await setCustomer(page, "Changed");
  await expect(page.getByText("Version 1 was printed. After saving, print again")).toBeVisible();
  await expect(page.getByRole("button", { name: "Print", exact: true })).toBeDisabled();
});
