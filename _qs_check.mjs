
import { chromium } from "playwright-core";

const exe = "ms-playwright/chromium-1260/chrome-win64/chrome.exe";
const browser = await chromium.launch({ executablePath: exe });
const results = [];
for (const page_path of ["privacy.html", "guides.html", "about.html"]) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push("PAGEERROR: " + e.message));
  page.on("console", m => { if (m.type() === "error") errors.push("CONSOLE: " + m.text()); });
  await page.goto("http://127.0.0.1:4173/" + page_path, { waitUntil: "load" });
  await page.waitForTimeout(600);

  const hasBtn = await page.locator("#quick-search").count();
  const qsLoaded = await page.evaluate(() => !!window.EPQuickSearch);
  const mounted = await page.evaluate(() => window.EPQuickSearch ? window.EPQuickSearch.isMounted() : null);

  // click the button
  let dialogOpenAfterClick = false;
  if (hasBtn) {
    await page.locator("#quick-search").click();
    await page.waitForTimeout(250);
    dialogOpenAfterClick = await page.evaluate(() => {
      const d = document.getElementById("quick-search-modal");
      return !!d && (d.open || d.hasAttribute("open"));
    });
  }

  // close via Esc, then Ctrl+K
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  await page.keyboard.press("Control+k");
  await page.waitForTimeout(250);
  const openAfterCtrlK = await page.evaluate(() => {
    const d = document.getElementById("quick-search-modal");
    return !!d && (d.open || d.hasAttribute("open"));
  });

  // close, press "/"
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  await page.keyboard.press("Slash");
  await page.waitForTimeout(250);
  const openAfterSlash = await page.evaluate(() => {
    const d = document.getElementById("quick-search-modal");
    return !!d && (d.open || d.hasAttribute("open"));
  });

  // type a query while open, see if results container exists
  let resultsHtmlLen = 0;
  if (openAfterSlash) {
    await page.keyboard.type("navi", { delay: 30 });
    await page.waitForTimeout(1200);
    resultsHtmlLen = await page.evaluate(() => (document.getElementById("quick-search-results")?.innerHTML || "").length);
  }

  results.push({ page: page_path, hasBtn, qsLoaded, mounted, dialogOpenAfterClick, openAfterCtrlK, openAfterSlash, resultsHtmlLen, errors });
  await ctx.close();
}
console.log(JSON.stringify(results, null, 2));
await browser.close();
