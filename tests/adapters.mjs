import { build, preview } from "vite";
import { chromium } from "playwright";
import { compile } from "svelte/compiler";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel:
    process.env.ITERHINT_BROWSER ||
    (process.platform === "win32" ? "msedge" : undefined),
});
try {
  const server = await preview({
    root: "examples/browser",
    preview: { host: "127.0.0.1", port: 0, open: false },
  });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    await page.goto(server.resolvedUrls.local[0]);
    await page.getByText("Guide me").click();
    await page.locator(".ih-option").click();
    await page.locator("input[data-iterhint-target]").fill("Example");
    await page.locator("button[data-iterhint-target]").click();
    await page.getByRole("dialog", { name: "Project created." }).waitFor();
    await page.getByText("Dismiss").click();
    assert.equal(await page.locator("main li").textContent(), "Example");
    await page.close();
    console.log("Plain browser example passed");
  } finally {
    await server.close();
  }
  const bundle = await build({
    logLevel: "error",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [
      {
        name: "svelte-fixture",
        load(id) {
          if (id.endsWith(".svelte"))
            return compile(readFileSync(id, "utf8"), {
              filename: id,
              generate: "client",
            }).js.code;
        },
      },
    ],
    build: {
      write: false,
      lib: { entry: "tests/adapters.js", formats: ["iife"], name: "Examples" },
    },
  });
  const code = (Array.isArray(bundle) ? bundle[0] : bundle).output[0].code;
  for (const framework of ["dom", "vue", "angular", "svelte"]) {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    await page.setContent("<app-root></app-root>");
    await page.addStyleTag({ path: "packages/dom/dist/styles.css" });
    await page.addScriptTag({ content: code });
    await page.evaluate((name) => window.setup(name), framework);
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    await click("Help");
    await page.getByRole("searchbox").fill("create");
    await page.getByRole("searchbox").press("Enter");
    await page.locator("[data-iterhint-target]").waitFor();
    await page.locator('[data-iterhint-cursor="tracking"]').waitFor();
    if (framework === "dom") {
      await page.evaluate(() => {
        document.querySelector("[data-iterhint]").disabled = true;
      });
      await page.locator('[data-iterhint-cursor="waiting"]').waitFor();
      await page.evaluate(() => {
        document.querySelector("[data-iterhint]").disabled = false;
      });
      await page.locator('[data-iterhint-cursor="tracking"]').waitFor();
      await page.evaluate(() => window.api.update(0, { scope: "another" }));
      await page.locator(".ih-prompt").waitFor({ state: "detached" });
      await click("Help");
      await page.keyboard.press("Escape");
      await page.locator(".ih-panel").waitFor({ state: "detached" });
      await click("Help");
      await page.keyboard.press("Enter");
    }
    await click("Save");
    await page.getByRole("dialog", { name: "Saved" }).waitFor();
    await click("Dismiss");
    await click("Help");
    await page.keyboard.press("Enter");
    await click("Pause");
    await click("Resume");
    await page.evaluate(() => window.dispose());
    await page.locator(".ih-prompt").waitFor({ state: "detached" });
    assert.equal(
      await page.locator("[data-iterhint-target],.ih-cursor,.ih-panel").count(),
      0,
    );
    assert.deepEqual(errors, []);
    await page.close();
    console.log(
      framework,
      "passed mount, selection, state, completion, pause and unmount",
    );
  }
} finally {
  await browser.close();
}
