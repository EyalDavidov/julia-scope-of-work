import { expect, test } from "@playwright/test";

test("workspace lists the templates and the sample scopes", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/harborline-demo\/jobs\/addendums$/);
  await expect(page.getByRole("heading", { level: 1, name: "Scope of Work" })).toBeVisible();

  for (const template of ["Interior painting", "Floor installation", "Cabinet installation"])
    await expect(page.getByRole("button", { name: `Use ${template} template` })).toBeVisible();

  for (const sample of ["Maple Street repaint", "Cedar Lane flooring", "Oak Avenue cabinets"])
    await expect(page.getByRole("link", { name: sample })).toBeVisible();
});
