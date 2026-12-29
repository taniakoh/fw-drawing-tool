import { bar, expect, NEXT_ID, newFw, createFw, SAMPLE, save, savedFw, setCustomer, test } from "./support/app";

test("a new FW is created, and is there after a reload and on the list", async ({ page, request }) => {
  await newFw(page, "12/3001", "Made-up Shipyard");
  await createFw(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: /12\/3001.*Made-up Shipyard/ })).toBeVisible();

  await page.getByRole("button", { name: "All FWs" }).click();
  const first = page.getByRole("row").nth(1); // last saved first
  await expect(first).toContainText("12/3001");
  await expect(first).toContainText("Made-up Shipyard");
  await expect(first).toContainText("v1");
  expect((await savedFw(request, NEXT_ID)).data).toMatchObject({ doNo: "12/3001", customer: "Made-up Shipyard" });
});

test("Create FW without a D/O No. says what's missing and creates nothing", async ({ page, request }) => {
  await page.goto("/fw/new");
  await page.getByRole("button", { name: "Create FW" }).click();
  await expect(page.getByText("Needed to save")).toHaveCount(2);
  await expect(page).toHaveURL(/\/fw\/new$/);
  expect((await request.get(`/api/fws/${NEXT_ID}`)).status()).toBe(404);
});

test("saving a change makes a new version, found again from the list", async ({ page, request }) => {
  await page.goto(`/fw/${SAMPLE.singmar}`);
  await setCustomer(page, "Singmar Test Yard");
  await save(page, 2);

  await page.getByRole("button", { name: "All FWs" }).click();
  await page.getByLabel("Find an FW").fill("test yard");
  await expect(page.getByRole("row")).toHaveCount(2); // the headings and the one FW
  await page.getByRole("link", { name: "09/0974" }).click();
  await expect(page.getByRole("heading", { name: /Singmar Test Yard/ })).toBeVisible();
  expect((await savedFw(request, SAMPLE.singmar)).versions.map((v) => v.version)).toEqual([2, 1]);
});

test("a duplicate is an FW of its own: changing it leaves the first one alone", async ({ page, request }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Actions for D/O 09/1561" }).click();
  await page.getByRole("menuitem", { name: "Duplicate" }).click();
  await expect(page).toHaveURL(new RegExp(`/fw/${NEXT_ID}$`));

  const original = await savedFw(request, SAMPLE.altech);
  const copy = await savedFw(request, NEXT_ID);
  expect(copy.data.slings).toEqual(original.data.slings);
  expect(copy.data.doNo).toBe(""); // a copy needs a D/O No. of its own before it can be saved
  await bar(page).getByRole("button", { name: "Add D/O No." }).click();
  const details = page.getByRole("group", { name: "FW details" });
  await details.getByLabel("D/O No.").fill("12/3002");
  await details.getByLabel("Customer").fill("Altech Two");
  await details.getByRole("button", { name: "Done" }).click();
  await save(page, 2);
  expect((await savedFw(request, NEXT_ID)).data).toMatchObject({ doNo: "12/3002", customer: "Altech Two" });
  expect(await savedFw(request, SAMPLE.altech)).toEqual(original);
});

test("deleting asks first; Keep it keeps the FW, Delete for good removes only that one", async ({ page, request }) => {
  await page.goto("/");
  const row = page.getByRole("row").filter({ hasText: "09/0953" });
  const askToDelete = async () => {
    await page.getByRole("button", { name: "Actions for D/O 09/0953" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    return page.getByRole("alertdialog", { name: "Delete D/O 09/0953?" });
  };
  await (await askToDelete()).getByRole("button", { name: "Keep it" }).click();
  await expect(row).toBeVisible();
  await savedFw(request, SAMPLE.sms);

  await (await askToDelete()).getByRole("button", { name: "Delete for good" }).click();
  await expect(row).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("row")).toHaveCount(5); // the headings and the four FWs left
  await page.goto(`/fw/${SAMPLE.sms}`);
  await expect(page.getByRole("heading", { name: "FW-2 not found" })).toBeVisible();
});
