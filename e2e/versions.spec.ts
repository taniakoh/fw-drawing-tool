import { expect, SAMPLE, save, savedFw, setCustomer, test } from "./support/app";

test("reverting saves the old version again as the newest, and keeps every version", async ({ page, request }) => {
  const v1 = await savedFw(request, SAMPLE.singmar);
  await page.goto(`/fw/${SAMPLE.singmar}`);
  await setCustomer(page, "Wrong Customer");
  await page.getByRole("region", { name: "Materials" }).getByLabel("Quantity").getByRole("spinbutton").fill("7");
  await save(page, 2);
  expect((await savedFw(request, SAMPLE.singmar)).data).not.toEqual(v1.data);

  const history = page.getByRole("dialog", { name: "Version history" });
  await page.getByRole("button", { name: "Version history" }).click();
  await expect(history.getByRole("listitem")).toHaveCount(2);
  await history.getByRole("button", { name: "Revert to this" }).click();
  await page.getByRole("alertdialog", { name: "Revert to version 1?" }).getByRole("button", { name: "Revert" }).click();

  await expect(page.getByText("FW-1 · version 3")).toBeVisible();
  await expect(page.getByRole("heading", { name: /09\/0974.*Singmar/ })).toBeVisible();
  await page.reload();
  await expect(page.getByText("FW-1 · version 3")).toBeVisible();
  const now = await savedFw(request, SAMPLE.singmar);
  expect(now.data).toEqual(v1.data);
  expect(now.versions.map((v) => v.version)).toEqual([3, 2, 1]);

  // version 2 is still there to go back to
  await page.getByRole("button", { name: "Version history" }).click();
  await history.getByRole("listitem").filter({ hasText: "v2" }).getByRole("button", { name: "Revert to this" }).click();
  await page.getByRole("alertdialog", { name: "Revert to version 2?" }).getByRole("button", { name: "Revert" }).click();
  await expect(page.getByRole("heading", { name: /Wrong Customer/ })).toBeVisible();
  expect((await savedFw(request, SAMPLE.singmar)).currentVersion).toBe(4);
});

test("an older version can't be reverted to over unsaved changes", async ({ page, request }) => {
  await page.goto(`/fw/${SAMPLE.singmar}`);
  await setCustomer(page, "Second");
  await save(page, 2);
  await setCustomer(page, "Not saved");
  await page.getByRole("button", { name: "Version history" }).click();
  const history = page.getByRole("dialog", { name: "Version history" });
  await expect(history.getByText("Save or discard your changes")).toBeVisible();
  await expect(history.getByRole("button", { name: "Revert to this" })).toBeDisabled();
  expect((await savedFw(request, SAMPLE.singmar)).data.customer).toBe("Second");
});
