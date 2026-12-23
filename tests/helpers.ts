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

/** Text on the page with a contrast below 4.5:1, the WCAG AA minimum for normal text. */
export function lowContrastText(page: Page) {
  return page.evaluate(() => {
    type Color = [number, number, number, number];
    const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    // The canvas turns any CSS color, also color-mix(), into plain numbers.
    const read = (color: string): Color => {
      canvas.clearRect(0, 0, 1, 1);
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const luminance = (color: Color) => {
      const [r, g, b] = color.slice(0, 3).map((value) => {
        const part = value / 255;
        return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const over = (top: Color, under: Color): Color =>
      [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1) as Color;
    // The workspace sections paint their background with border-image, so read it from the variable.
    const bands: Record<string, string> = {
      "addendums-documents": "--band-scopes",
      "addendums-templates": "--band-templates",
      "addendums-settings": "--band-settings",
    };
    // The page background is a gradient, which has no background color to read either.
    const pageColor = read(getComputedStyle(document.querySelector(".studio")!).getPropertyValue("--studio-bg"));
    const found = new Set<string>();
    for (const element of document.querySelectorAll<HTMLElement>(".studio *")) {
      const hasText = [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim());
      const box = element.getBoundingClientRect();
      if (!hasText || !box.width || !box.height || element.closest(":disabled, [aria-disabled=true], [aria-hidden=true]")) continue;
      const style = getComputedStyle(element);
      if (style.visibility === "hidden") continue;
      const layers: Color[] = [];
      for (let at: Element | null = element; at; at = at.parentElement) {
        const own = getComputedStyle(at);
        layers.push(read(own.backgroundColor));
        if (bands[at.id]) layers.push(read(own.getPropertyValue(bands[at.id])));
        if (layers.some((layer) => layer[3] === 1)) break;
      }
      const background = layers.reverse().reduce((under, layer) => over(layer, under), pageColor);
      const [low, high] = [luminance(over(read(style.color), background)), luminance(background)].sort((a, b) => a - b);
      const contrast = (high + 0.05) / (low + 0.05);
      if (contrast < 4.5) found.add(`${contrast.toFixed(2)} ${element.tagName}.${element.className} "${element.textContent!.trim().slice(0, 30)}"`);
    }
    return [...found];
  });
}

/** The text lines of the PDF on screen, as the customer reads them. */
export async function pdfLines(page: Page) {
  const bytes = await page
    .locator("a.addendum-pdf-open")
    .evaluate(async (link: HTMLAnchorElement) => [...new Uint8Array(await (await fetch(link.href)).arrayBuffer())]);
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const document = await getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
  const lines: string[] = [];
  for (let number = 1; number <= document.numPages; number++) {
    const { items } = await (await document.getPage(number)).getTextContent();
    for (const item of items) if ("str" in item && item.str.trim()) lines.push(item.str);
  }
  return lines;
}
