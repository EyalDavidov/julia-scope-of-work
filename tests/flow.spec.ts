import { expect, test } from "@playwright/test";
import { continueTo, startFromTemplate, WORKSPACE } from "./helpers";

test("a manager can take a scope from template to sent, and it survives a refresh", async ({ page }) => {
  await startFromTemplate(page, "Interior painting");

  await page.getByLabel("Scope of Work title").fill("Hallway repaint");
  await page.getByLabel("First name").fill("Robin");
  await page.getByLabel("Last name").fill("Park");
  await page.getByLabel("Email").fill("robin@example.test");
  await continueTo(page, "Work & dates");

  await page.getByLabel("Work area").fill("Upstairs hallway");
  await expect(page.getByLabel("Scope wording · Interior painting")).toHaveValue(/Work area: Upstairs hallway/);
  await continueTo(page, "Payments");

  await page.getByLabel("Price for Interior painting").fill("1800");
  await expect(page.getByText("$1,800.00").first()).toBeVisible();
  await continueTo(page, "Document");

  await expect(page.getByRole("figure", { name: "Page 1 of 1" })).toBeVisible();
  // Autosave can swallow a click on Review (see REVIEW.md), so let it finish first.
  await expect(page.getByText("All changes saved")).toBeVisible();
  await continueTo(page, "Review");

  // Review opens with the button enabled for a few ms, then disables it while the preview regenerates.
  const create = page.getByRole("button", { name: "Create scope of work" });
  await expect(create).toBeDisabled();
  await expect(create).toBeEnabled();
  await create.click();
  await expect(page.getByText("Ready to send when you are")).toBeVisible();
  await page.getByRole("button", { name: "Send to customer" }).click();
  await expect(page.getByText("Scope of Work sent to robin@example.test.")).toBeVisible();

  await page.reload();
  await expect(page.getByText("This scope of work was sent.")).toBeVisible();
  await expect(page.getByText("Upstairs hallway").first()).toBeVisible();
  await expect(page.getByText("Total price: 1800")).toBeVisible();

  await page.goto(WORKSPACE);
  const row = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: "Hallway repaint" }) });
  await expect(row.getByText("Sent", { exact: true })).toBeVisible();
});
