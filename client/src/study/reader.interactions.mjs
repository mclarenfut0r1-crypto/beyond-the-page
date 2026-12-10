// Run with a dev server: READER_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node client/src/study/reader.interactions.mjs
// Exercises the live curated chapter data without making database writes.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { chromium } = await import(
  process.env.READER_PLAYWRIGHT_MODULE || "playwright"
);
const baseURL = process.env.READER_BASE_URL || "http://localhost:3000";
const chapter = JSON.parse(
  await readFile(new URL("./scene-1.json", import.meta.url), "utf8")
);
const quote = chapter.blocks[0];
const critic = chapter.blocks[1];
assert.equal(quote.kind, "primary");
assert.equal(critic.kind, "critic");
const browser = await chromium.launch({
  executablePath: process.env.READER_CHROMIUM || "/usr/bin/chromium",
  headless: true,
  args: ["--no-sandbox"],
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 1100 },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", e => errors.push(e.message));
async function stage(n) {
  await page.locator(`#reader[data-reader-stage="${n}"]`).waitFor();
}
async function currentFocus() {
  await page.evaluate(
    () =>
      new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      )
  );
  return page.evaluate(() => document.activeElement.id);
}
async function backToEvidence() {
  await page.getByRole("button", { name: "Chapter 01", exact: true }).click();
  await stage(2);
}
try {
  await page.goto(baseURL, { waitUntil: "networkidle" });
  await stage(1);
  assert.equal(await page.locator(".cabinet-tabs [data-chapter]").count(), 13);
  assert.equal(await page.locator(".reader-folder-rack").count(), 0);
  const cabinet = page.locator(".cabinet");
  async function activeChapter(n) {
    await page.waitForFunction(
      value =>
        document.querySelector(".cabinet")?.dataset.active === String(value),
      n
    );
    assert.equal(
      await page
        .locator('.cabinet-tabs [aria-current="true"]')
        .getAttribute("data-chapter"),
      String(n)
    );
    assert.equal(
      await page.locator(".cabinet-folio > span").first().innerText(),
      String(n).padStart(2, "0")
    );
    const label = await page
      .locator(`#reader-folder-${n}`)
      .getAttribute("aria-label");
    assert.ok(label.endsWith(await page.locator(".cabinet-title").innerText()));
  }
  await activeChapter(1);
  await page.getByRole("button", { name: "Next folder", exact: true }).click();
  await activeChapter(2);
  await stage(1);
  await page
    .getByRole("button", { name: "Previous folder", exact: true })
    .click();
  await activeChapter(1);
  assert.equal(
    await page
      .getByRole("button", { name: "Previous folder", exact: true })
      .isDisabled(),
    true
  );
  // Hover previews, but a stationary pointer cannot undo arrow-key browsing.
  await page.locator("#reader-folder-4").hover();
  await activeChapter(4);
  await page.locator("#reader-folder-4").focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await currentFocus(), "reader-folder-5");
  await activeChapter(5);
  await page.waitForTimeout(120);
  await activeChapter(5);
  await page.keyboard.press("ArrowLeft");
  assert.equal(await currentFocus(), "reader-folder-4");
  await activeChapter(4);
  // A number click opens in one step, including the selected opening state.
  await page.locator("#reader-folder-13").evaluate(button => button.click());
  await activeChapter(13);
  assert.equal(await cabinet.getAttribute("data-opening"), "13");
  await stage(2);
  await page.getByRole("button", { name: "All chapters", exact: true }).click();
  await stage(1);
  assert.equal(await currentFocus(), "reader-folder-13");
  await activeChapter(13);
  assert.equal(
    await page
      .getByRole("button", { name: "Next folder", exact: true })
      .isDisabled(),
    true
  );
  assert.equal(await page.locator(".reader-focused").count(), 0);
  await page.locator("#reader-folder-1").focus();
  await page.keyboard.press("End");
  assert.equal(await currentFocus(), "reader-folder-13");
  await activeChapter(13);
  await page.keyboard.press("Home");
  assert.equal(await currentFocus(), "reader-folder-1");
  await activeChapter(1);
  await page.keyboard.press("Enter");
  await stage(2);
  assert.equal(await currentFocus(), "reader-chapter-title");
  assert.equal(
    await page.locator("[data-evidence-index]").count(),
    chapter.blocks.length
  );
  assert.equal(await page.locator(".reader-focused").count(), 0);
  await page.locator("#reader-evidence-1-0").focus();
  await page.keyboard.press("Space");
  await stage(3);
  assert.equal(await currentFocus(), "reader-detail-title");
  assert.equal(await page.locator("[data-evidence-index]").count(), 0);
  assert.equal(await page.locator(".reader-focused").count(), 1);
  assert.ok(
    (await page.locator(".reader-focused").innerText()).includes(
      `“${quote.evidence}”`
    )
  );
  const urls = await page
    .locator(".reader-focused a")
    .evaluateAll(links => links.map(a => a.getAttribute("href")));
  assert.ok(quote.sources.every(source => urls.includes(source.url)));
  await backToEvidence();
  assert.equal(await currentFocus(), "reader-evidence-1-0");
  const tab = page.locator("#reader-evidence-1-1");
  await tab.scrollIntoViewIfNeeded();
  const rect = await tab.boundingBox();
  await page.mouse.move(rect.x + 60, rect.y + 55);
  await page.mouse.down();
  await page.mouse.move(rect.x + 140, rect.y + 57, { steps: 12 });
  await page.mouse.up();
  await stage(3);
  assert.match(
    await page.locator(".reader-focused").innerText(),
    /Critical reading · paraphrase/i
  );
  assert.ok(
    !(await page.locator(".reader-focused").innerText()).includes(
      `“${critic.passage}”`
    )
  );
  await backToEvidence();
  assert.equal(await currentFocus(), "reader-evidence-1-1");
  // A sub-threshold drag snaps back instead of falling through to click.
  const r = await tab.boundingBox();
  await page.mouse.move(r.x + 60, r.y + 50);
  await page.mouse.down();
  await page.mouse.move(r.x + 82, r.y + 50, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  await stage(2);
  await page.waitForTimeout(150);
  await tab.click();
  await stage(3);
  await page.getByRole("button", { name: "All chapters", exact: true }).click();
  await stage(1);
  assert.equal(await currentFocus(), "reader-folder-1");
  await activeChapter(1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Open chapter", exact: true }).click();
  await stage(2);
  await page.locator("#reader-evidence-1-0").click();
  await stage(3);
  assert.equal(
    await page
      .locator(".reader-focused")
      .evaluate(el => getComputedStyle(el).animationName),
    "none"
  );
  await page.screenshot({
    path: "/tmp/reader-detail-desktop.png",
    fullPage: false,
  });
  await backToEvidence();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    true
  );
  await page.locator("#reader-evidence-1-0").scrollIntoViewIfNeeded();
  await page.screenshot({
    path: "/tmp/reader-evidence-mobile.png",
    fullPage: false,
  });
  // CDP produces real touch sequences; pan-y remains browser-controlled.
  const cdp = await context.newCDPSession(page);
  async function touchTarget() {
    const el = page.locator("#reader-evidence-1-0");
    await el.evaluate(node =>
      node.scrollIntoView({ behavior: "instant", block: "center" })
    );
    await page.waitForTimeout(160);
    const r = await el.boundingBox();
    const x = r.x + r.width * 0.35,
      y = r.y + r.height * 0.5;
    assert.equal(
      await page.evaluate(
        ([a, b]) => document.elementFromPoint(a, b)?.closest("button")?.id,
        [x, y]
      ),
      "reader-evidence-1-0"
    );
    return { x, y };
  }
  const { x, y } = await touchTarget();
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  for (let d = 10; d <= 80; d += 10)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x + d, y: y + 1 }],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await stage(3);
  await backToEvidence();
  const v = await touchTarget();
  const before = await page.evaluate(() => scrollY);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: v.x, y: v.y }],
  });
  for (let d = 10; d <= 90; d += 10)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: v.x + 1, y: v.y - d }],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await page.waitForTimeout(350);
  await stage(2);
  assert.ok(
    (await page.evaluate(() => scrollY)) > before,
    "Vertical touch gesture must scroll without opening a card"
  );
  await page.goto(`${baseURL}/themes`, { waitUntil: "networkidle" });
  const voiceTheme = page.locator(".theme-card").filter({
    has: page.getByRole("heading", { name: "Voice & Irony", exact: true }),
  });
  await voiceTheme
    .getByRole("button")
    .filter({ hasText: "Chapter 01" })
    .click();
  await stage(3);
  assert.match(
    await page.locator("#reader-detail-title").innerText(),
    new RegExp(
      chapter.blocks.find(block => block.themes.includes("voice")).group
    )
  );
  await page.getByRole("button", { name: "Add my note", exact: true }).click();
  await page.getByRole("dialog", { name: "Write a note" }).waitFor();
  await page.getByRole("button", { name: "Close dialog", exact: true }).click();
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.locator(".annotations-print").isVisible(), true);
  assert.equal(await page.locator(".reader-focused").isVisible(), false);
  assert.equal(await page.locator(".study-hero").isVisible(), false);
  assert.equal(
    await page.locator(".annotations-print .annotation-print-block").count(),
    chapter.blocks.length
  );
  await page.emulateMedia({ media: "screen" });
  assert.deepEqual(errors, []);
  console.log(
    "PASS: 13-file cabinet; preview; browse boundaries; stationary pointer; keyboard; one-step click; open action; drag threshold; real horizontal touch; vertical scrolling; single annotation; source links; back focus; reduced motion; mobile overflow."
  );
} finally {
  await browser.close();
}
