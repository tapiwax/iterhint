import { build } from "vite";
import assert from "node:assert/strict";
export async function journeys(page) {
  const bundle = await build({
    logLevel: "error",
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    build: {
      write: false,
      lib: { entry: "tests/journeys.jsx", name: "Journey", formats: ["iife"] },
    },
  });
  await page.goto("about:blank");
  await page.addStyleTag({ path: "packages/react/dist/styles.css" });
  await page.addScriptTag({
    content: (Array.isArray(bundle) ? bundle[0] : bundle).output[0].code,
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Guide me");
  const search = page.getByRole("searchbox");
  await search.waitFor();
  assert.equal(
    await page.locator(".ih-list button").first().getAttribute("aria-label"),
    "Parent",
  );
  await search.fill("absent");
  await page.getByText(/No matching/).waitFor();
  await search.fill("accounts");
  await page.locator('[data-overflow-state="fits"] button').waitFor();
  await search.press("ArrowDown");
  await page.keyboard.press("Enter");
  const target = page.locator("[data-iterhint-target]");
  await page.getByText(/Expand this section/).waitFor();
  await target.click();
  await page.getByText(/Enable editing/).waitFor();
  await target.click();
  await page.locator("input[data-iterhint-target]").waitFor();
  await click("Start child");
  await page.locator('[role="dialog"] .ih-prompt').waitFor();
  await click("Confirm details");
  await page.getByText("Completed 0").waitFor();
  await click("Return to Parent");
  await page.locator("input[data-iterhint-target]").waitFor();
  await click("Finish route");
  await page.getByText("Route complete").waitFor();
  await click("Dismiss");
  await page.getByText("Route complete").waitFor({ state: "hidden" });
  console.log(
    "Passed search, prerequisites, fallback, nested return, portal, confirmation and route completion",
  );
}
