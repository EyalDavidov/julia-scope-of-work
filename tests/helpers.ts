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

export async function goToStep(page: Page, step: string) {
  await page.getByRole("navigation", { name: "Scope of Work steps" }).getByRole("button", { name: step }).click();
  await expectStep(page, step);
}

export async function openScope(page: Page, title: string) {
  await page.goto(WORKSPACE);
  await page.getByRole("link", { name: title }).click();
  await expectStep(page, "Customer");
}

/**
 * Opens Maple Street with jobs in the older format, which new scopes no longer create.
 * An edit comes first, because the app stores its samples only once something is saved.
 */
export async function openOlderDraft(page: Page, projects: Record<string, unknown>[]) {
  const title = "Maple Street repaint";
  await openScope(page, title);
  await page.getByLabel("Last name").fill("Older");
  await expect.poll(async () => (await savedScope(page, title))?.payload).toMatchObject({ lastName: "Older" });
  await page.goto("about:blank");
  await page.goto(WORKSPACE);
  await page.evaluate(
    ([wanted, jobs]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("julia-scope-exercise", 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const change = open.result.transaction("workspace", "readwrite");
          const store = change.objectStore("workspace");
          const read = store.get("demo");
          read.onsuccess = () => {
            read.result.scopes.find((scope: SavedScope) => scope.title === wanted).payload.projects = jobs;
            store.put(read.result, "demo");
          };
          change.onabort = () => reject(change.error);
          change.oncomplete = () => {
            open.result.close();
            resolve();
          };
        };
      }),
    [title, projects] as const,
  );
  await openScope(page, title);
}

/** Fills a scope and stops on Document, the first step where the PDF is generated. */
export async function fillScope(page: Page, details: { title: string; firstName: string; email: string; price: string }) {
  await startFromTemplate(page, "Interior painting");
  await page.getByLabel("Scope of Work title").fill(details.title);
  await page.getByLabel("First name").fill(details.firstName);
  await page.getByLabel("Email").fill(details.email);
  await continueTo(page, "Work & dates");
  await page.getByLabel("Work area").fill("Kitchen walls");
  await continueTo(page, "Payments");
  await page.getByLabel("Price for Interior painting").fill(details.price);
  await continueTo(page, "Document");
}
