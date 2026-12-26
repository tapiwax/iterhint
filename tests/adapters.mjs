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
  for (const framework of ["dom", "react", "vue", "angular", "svelte"]) {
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
    if (framework === "dom")
      await page.locator("button span").filter({ hasText: "Save" }).click();
    else await click("Save");
    assert.equal(await page.evaluate(() => window.activations), 1);
    await page.getByRole("dialog", { name: "Saved" }).waitFor();
    await click("Dismiss");
    await click("Help");
    await page.keyboard.press("Enter");
    await click("Pause");
    await click("Resume");
    if (framework === "dom") await checkWorkflow(page, click);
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

async function checkWorkflow(page, click) {
  await page.evaluate(() => {
    const a = window.api;
    a.end();
    document
      .querySelector("app-root")
      .insertAdjacentHTML(
        "beforeend",
        '<button id="reopen">Reopen</button><section role="dialog" hidden><button id="inside" disabled>Save</button><div role="alert"></div></section>',
      );
    const base = {
      id: "export",
      title: "Export",
      description: "Download",
      success: "Exported",
      steps: [
        {
          id: "save",
          target: "save",
          instruction: "Save export",
          satisfied: () => false,
        },
      ],
      succeeded: (now, initial) => now > initial,
      revision: (n) => n,
      controls: { save: /^Save$/, open: "#reopen" },
      recovery: {
        disabledText: "Blocked",
        error: "[role=alert]",
        prerequisites: [{ target: "open", instruction: "Reopen the form" }],
      },
    };
    window.removeTasks = a.register([
      {
        ...base,
        visibleWhen: "[data-ready]",
        recommendWhen: (n) => n === 2,
        completeOn: {
          event: "saved",
          matches: (e, state) => e.detail === state,
        },
      },
      {
        ...base,
        id: "review",
        title: "Review",
        review: { save: { withoutTarget: true, sensitive: true } },
        onGuidanceFinished: () => (window.reviewed = true),
      },
    ]);
  });
  await click("Help");
  const input = page.getByRole("searchbox");
  await input.fill("exp");
  await page.getByRole("status").waitFor();
  await page.evaluate(() =>
    document.querySelector("#reopen").setAttribute("data-ready", ""),
  );
  await page.locator(".ih-option").filter({ hasText: "Export" }).waitFor();
  await page.evaluate(() => window.api.update(2));
  await page.locator(".ih-option").filter({ hasText: "Recommended" }).waitFor();
  assert.equal(await input.inputValue(), "exp");
  assert(await input.evaluate((el) => document.activeElement === el));
  await input.press("Enter");
  await page.evaluate(() => (document.querySelector("section").hidden = false));
  await page.getByText("Blocked", { exact: true }).waitFor();
  await page.evaluate(
    () => (document.querySelector("[role=alert]").textContent = "Invalid"),
  );
  await page.locator("[role=alert][data-iterhint-target]").waitFor();
  await page.evaluate(() => {
    document.querySelector("section").hidden = true;
    document.querySelector("[data-iterhint]").hidden = true;
  });
  await page.getByText("Reopen the form", { exact: true }).waitFor();
  await page.evaluate(() => {
    window.api.update(3);
    document.dispatchEvent(new CustomEvent("saved", { detail: 2 }));
  });
  assert.equal(await page.locator(".ih-panel").count(), 0);
  await page.evaluate(() =>
    document.dispatchEvent(new CustomEvent("saved", { detail: 3 })),
  );
  await page.getByText("Exported", { exact: true }).waitFor();
  await click("Dismiss");
  await page.evaluate(() => window.api.start("review"));
  await click("Finish guide");
  assert(await page.evaluate(() => window.reviewed));
  assert.equal(await page.locator(".ih-panel").count(), 0);
  await page.evaluate(() => {
    window.removeTasks();
    window.api.open();
  });
  assert.equal(await page.locator(".ih-option").count(), 1);
  await page.keyboard.press("Escape");
}
