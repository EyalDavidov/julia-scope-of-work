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

export interface SavedScope {
  title: string;
  status: string;
  revision: number;
  payload: Record<string, unknown>;
}

/** Reads what was really stored, so a test does not rely on what the screen claims. */
export async function savedScope(page: Page, title: string): Promise<SavedScope | undefined> {
  return page.evaluate(
    (wanted) =>
      new Promise<SavedScope | undefined>((resolve, reject) => {
        const open = indexedDB.open("julia-scope-exercise", 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const read = open.result.transaction("workspace").objectStore("workspace").get("demo");
          read.onerror = () => reject(read.error);
          read.onsuccess = () => {
            open.result.close();
            resolve(read.result?.scopes.find((scope: SavedScope) => scope.title === wanted));
          };
        };
      }),
    title,
  );
}
