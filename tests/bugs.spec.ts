import { expect, test } from "@playwright/test";
import { continueTo, expectStep, savedScope, startFromTemplate, WORKSPACE } from "./helpers";

// Autosave runs 1.8 s after a change. Proving that nothing is saved means outwaiting it.
const LONGER_THAN_AUTOSAVE = 2500;

test.describe("B1: opening a scope must not change it", () => {
  test("a ready scope stays ready", async ({ page }) => {
    await page.goto(WORKSPACE);
    await page.getByRole("link", { name: "Cedar Lane flooring" }).click();
    await expectStep(page, "Customer");
    await page.waitForTimeout(LONGER_THAN_AUTOSAVE);
    await page.getByRole("button", { name: "Close" }).click();

    const row = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: "Cedar Lane flooring" }) });
    await expect(row.getByText("Ready to send")).toBeVisible();
    // Nothing is stored until the first save, so an untouched sample has no saved copy.
    expect((await savedScope(page, "Cedar Lane flooring"))?.revision ?? 1).toBe(1);
  });

  test("a draft keeps its own document settings", async ({ page }) => {
    await startFromTemplate(page, "Interior painting");
    await page.getByLabel("Scope of Work title").fill("Green draft");
    await page.getByLabel("First name").fill("Robin");
    await continueTo(page, "Work & dates");
    await continueTo(page, "Payments");
    await continueTo(page, "Document");
    await page.getByRole("tab", { name: "Style" }).click();
    await page.getByRole("radio", { name: "Green" }).check({ force: true });
    await page.getByRole("tab", { name: "Content" }).click();
    await page.getByLabel("Agreement or footer note").fill("My own footer");
    await expect
      .poll(async () => (await savedScope(page, "Green draft"))?.payload)
      .toMatchObject({ documentAccent: "green", footerText: "My own footer" });
    const before = await savedScope(page, "Green draft");

    await page.getByRole("button", { name: "Close" }).click();
    await page.getByRole("link", { name: "Green draft" }).click();
    await expectStep(page, "Customer");
    await page.waitForTimeout(LONGER_THAN_AUTOSAVE);

    expect(await savedScope(page, "Green draft")).toEqual(before);
    await page.getByRole("button", { name: "Step 4: Document" }).click();
    await page.getByRole("tab", { name: "Content" }).click();
    await expect(page.getByLabel("Agreement or footer note")).toHaveValue("My own footer");
  });

  test("a new scope still starts with the company defaults", async ({ page }) => {
    await startFromTemplate(page, "Interior painting");
    await page.getByLabel("Scope of Work title").fill("Fresh scope");
    await page.getByLabel("First name").fill("Robin");
    await expect
      .poll(async () => (await savedScope(page, "Fresh scope"))?.payload)
      .toMatchObject({ footerText: "Prepared by Harborline Renovations.", documentAccent: "blue" });
  });
});
