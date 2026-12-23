import { expect, test } from "@playwright/test";
import { continueTo, fillScope, openScope, startFromTemplate } from "./helpers";

test("the header always says which scope is open, for whom and in what state", async ({ page }) => {
  await startFromTemplate(page, "Interior painting");
  const header = page.locator("header").filter({ has: page.getByRole("button", { name: "Close" }) });
  await expect(header.getByRole("heading", { level: 1 })).toHaveText("New scope of work");
  await expect(header).toContainText("No customer yet");

  await fillScope(page, { title: "Hallway repaint", firstName: "Robin", email: "robin@example.test", price: "1800" });
  await expect(header.getByRole("heading", { level: 1 })).toHaveText("Hallway repaint");
  await expect(header).toContainText("Robin");
  await expect(header).toContainText("Draft");

  await openScope(page, "Cedar Lane flooring");
  await expect(header).toContainText("Avery Lane");
  await expect(header).toContainText("Ready to send");
});

test("every step fits the screen, with readable text and large enough controls", async ({ page }) => {
  await fillScope(page, { title: "Hallway repaint", firstName: "Robin", email: "robin@example.test", price: "1800" });
  const check = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const steps = page.getByRole("navigation", { name: "Scope of Work steps" }).getByRole("button");
    const footer = page.locator("footer").getByRole("button");
    for (const button of [...(await steps.all()), ...(await footer.all())])
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const fontSizes = await page
      .locator("header, nav[aria-label='Scope of Work steps']")
      .locator("h1, p, button, span")
      .evaluateAll((elements) => elements.map((element) => parseFloat(getComputedStyle(element).fontSize)));
    expect(Math.min(...fontSizes)).toBeGreaterThanOrEqual(13);
  };
  await check();
  await continueTo(page, "Review");
  await check();
});
