import { journeys } from "./journeys.mjs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";

const browser = await chromium.launch({
  channel:
    process.env.ITERHINT_BROWSER ||
    (process.platform === "win32" ? "msedge" : undefined),
});
let server;
try {
  server = await preview({
    root: "examples/studio",
    preview: { host: "127.0.0.1", port: 0, open: false },
  });
  const page = await browser.newPage({
    viewport: { width: 1120, height: 770 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(4500);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const target = page.locator("[data-iterhint-target]");
  const spot = page.locator("[data-iterhint-spotlight]");
  const prompt = page.getByRole("group", { name: "Guide instructions" });
  const pick = async (title) => {
    await button("Guide me").click();
    await button(title).click();
    await prompt.waitFor();
  };
  const checkPosition = async () => {
    await page.waitForTimeout(760);
    const a = await prompt.boundingBox();
    const b = await target.boundingBox();
    const size = page.viewportSize();
    assert(
      a &&
        b &&
        a.x >= 0 &&
        a.y >= 0 &&
        a.x + a.width <= size.width &&
        a.y + a.height <= size.height,
    );
    assert(
      a.x >= b.x + b.width ||
        a.y >= b.y + b.height ||
        a.x + a.width <= b.x ||
        a.y + a.height <= b.y,
    );
  };
  await page.goto(server.resolvedUrls.local[0]);
  await page.evaluate(() => {
    HTMLElement.prototype.showPopover = function () {
      throw new DOMException("transition", "InvalidStateError");
    };
  });
  await button("Guide me").click();
  const list = page.locator(".ih-list");
  await list.evaluate((el) => (el.style.maxHeight = "105px"));
  await page.locator('[data-overflow-state="start"]').waitFor();
  await list.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await page.locator('[data-overflow-state="end"]').waitFor();
  await button("Create a project").click();
  await prompt.waitFor();
  assert.equal(await prompt.getAttribute("popover"), null);
  await button("End guide").click();
  await page.reload();
  const theme = page.getByLabel("Theme", { exact: true });
  const background = () =>
    page.locator("body").evaluate((el) => getComputedStyle(el).backgroundColor);
  assert.equal(await theme.inputValue(), "system");
  await page.emulateMedia({ colorScheme: "light" });
  const light = await background();
  await page.emulateMedia({ colorScheme: "dark" });
  const dark = await background();
  assert.notEqual(light, dark);
  await theme.selectOption("light");
  assert.equal(await background(), light);
  await page.reload();
  assert.equal(await theme.inputValue(), "light");
  assert.equal(await background(), light);
  await page.emulateMedia({ colorScheme: "light" });
  await theme.selectOption("dark");
  assert.equal(await background(), dark);
  await theme.selectOption("system");
  assert.equal(await background(), light);
  console.log("Passed system theme changes, manual overrides and persistence");
  await page.getByLabel("Simulate one failed save").check();
  await button("Guide me").click();
  await button("Create a project").waitFor();
  await page.waitForFunction(
    () =>
      document.activeElement?.getAttribute("aria-label") === "Create a project",
  );
  await page.keyboard.press("j");
  await page.waitForFunction(
    () =>
      document.activeElement?.getAttribute("aria-label") === "Find a project",
  );
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("k");
  await page.keyboard.press("Enter");
  await prompt.waitFor();
  await checkPosition();
  const cursor = await page.locator("[data-iterhint-cursor]").elementHandle();
  await button("New project").click();
  await checkPosition();
  await button("Cancel").click();
  await button("New project").click();
  assert(await cursor.evaluate((e) => e.isConnected));
  await button("Pause").click();
  assert.equal(await target.count(), 0);
  await button("Resume").click();
  const name = page.getByLabel("Project name");
  await name.fill("Atlas sketches");
  await page.getByRole("alert").waitFor();
  assert.equal(await target.inputValue(), "Atlas sketches");
  await name.fill("Test project");
  await page.getByLabel("Label colour").selectOption("Jade");
  await checkPosition();
  await button("Save project").click();
  await page.getByText("Could not save. Try again.").waitFor();
  await button("Save project").click();
  await page.getByText("Project created.").waitFor();
  assert.equal(
    await page
      .getByRole("list", { name: "Suggested guides" })
      .getByRole("button")
      .count(),
    3,
  );
  await button("Find a project").click();
  await target.fill("Test");
  await target.press("Enter");
  await page.getByText("Project found.").waitFor();
  await button("All guides").click();
  await button("Filter by colour").click();
  await target.selectOption("Jade");
  await button("Clear filter").click();
  await page.getByText("Filter cleared.").waitFor();
  await button("Dismiss").click();
  console.log(
    "Passed keyboard, modal continuity, validation, retry, completion and chaining",
  );
  await pick("Create a project");
  await page.getByLabel("Read-only mode").check();
  await prompt.waitFor({ state: "hidden" });
  await button("Guide me").click();
  assert.equal(await button("Create a project").count(), 0);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 680 });
  await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
  await pick("Find a project");
  await checkPosition();
  assert.equal(await prompt.evaluate((e) => e.getAnimations().length), 0);
  await button("End guide").click();
  await page.emulateMedia({
    reducedMotion: "no-preference",
    forcedColors: "none",
  });
  await page.setViewportSize({ width: 1120, height: 770 });
  await pick("Find a project");
  await page.mouse.move(5, 5);
  await page.locator("[data-iterhint-idle]").waitFor({ timeout: 7500 });
  await spot.waitFor({ timeout: 7500 });
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector("[data-iterhint-spotlight]"))
        .opacity === "1",
    undefined,
    { timeout: 7000 },
  );
  assert.match(await spot.evaluate((e) => e.style.mask), /radial-gradient/);
  await page.mouse.move(30, 20);
  await spot.waitFor({ state: "hidden" });
  await button("End guide").click();
  await journeys(page);
  assert.deepEqual(errors, []);
  console.log(
    "Passed permissions, narrow screen, motion settings and inactivity spotlight",
  );
} finally {
  if (server) await server.close();
  await browser.close();
}
