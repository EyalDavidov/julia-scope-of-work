import { expect, type Page } from "@playwright/test";

export const WORKSPACE = "/harborline-demo/jobs/addendums";

export async function startFromTemplate(page: Page, template: string) {
  await page.goto(WORKSPACE);
  await page.getByRole("button", { name: `Use ${template} template` }).click();
  await expectStep(page, "Customer");
}

/** The stepper marks the current step, so this does not depend on headings the redesign may reword. */
export async function expectStep(page: Page, step: string) {
  await expect(
    page.getByRole("navigation", { name: "Scope of Work steps" }).getByRole("button", { name: step }),
  ).toHaveAttribute("aria-current", "step");
}

/** The label is "Continue to payments" on desktop and "Continue" on a phone. */
export async function continueTo(page: Page, step: string) {
  await page.getByRole("button", { name: /^Continue/ }).click();
  await expectStep(page, step);
}
