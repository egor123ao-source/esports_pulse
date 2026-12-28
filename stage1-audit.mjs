
import { chromium } from 'file:///C:/Users/User1/AppData/Roaming/npm/node_modules/playwright/index.mjs';

const URL = "http://127.0.0.1:4173";
const PAGES = ["/index.html", "/players.html", "/calendar.html", "/matches.html"];

const browser = await chromium.launch({ executablePath: 'D:/esports-pulse/ms-playwright/chromium-1260/chrome-win64/chrome.exe' });
const results = {};
for (const [width, height, tag] of [[1440,900,"desktop"],[390,844,"mobile"]]) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  let errors = [], failed = [];
  page.on("console", m => { if (m.type() === "error") errors.push(m.text().slice(0,200)); });
  page.on("pageerror", e => errors.push("PAGEERROR: " + String(e).slice(0,200)));
  page.on("response", r => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url().slice(0,100)}`); });
  for (const path of PAGES) {
    const key = `${tag}${path}`;
    try { await page.goto(URL + path, { waitUntil: "networkidle", timeout: 45000 }); }
    catch (e) { errors.push("NAV FAIL " + path + ": " + e.message.slice(0,120)); }
    await page.waitForTimeout(1200);
    const info = await page.evaluate(() => {
      const out = { headerIssues: [], headerBox: null, docOverflowX: 0 };
      const hdr = document.querySelector(".site-header") || document.querySelector("header");
      if (hdr) { const r = hdr.getBoundingClientRect(); out.headerBox = { w: Math.round(r.width), h: Math.round(r.height) }; }
      // горизонтальный скролл документа
      out.docOverflowX = Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth);
      // прямые наложения в шапке между интерактивными контролами
      const ctl = [...document.querySelectorAll(".header-actions > *, #main-nav > a, .brand")];
      const boxes = ctl.map(el => ({ el: el.id || el.className.toString().slice(0,30) || el.tagName, r: el.getBoundingClientRect() }))
                       .filter(b => b.r.width > 0 && b.r.height > 0);
      for (let i = 0; i < boxes.length; i++) for (let j = i+1; j < boxes.length; j++) {
        const a = boxes[i].r, b = boxes[j].r;
        const ox = Math.min(a.right,b.right) - Math.max(a.left,b.left);
        const oy = Math.min(a.bottom,b.bottom) - Math.max(a.top,b.top);
        if (ox > 2 && oy > 2) out.headerIssues.push(`OVERLAP ${boxes[i].el} <-> ${boxes[j].el} (${Math.round(ox)}x${Math.round(oy)}px)`);
      }
      // кнопка быстрого поиска: обрезка текста / перенос строк / высота
      const qs = document.querySelector("#quick-search");
      if (qs) {
        const r = qs.getBoundingClientRect();
        out.quickSearch = { w: Math.round(r.width), h: Math.round(r.height),
          scrollW: qs.scrollWidth, clientW: qs.clientWidth,
          hasSvg: !!qs.querySelector("svg"), title: (qs.title||"").slice(0,40) };
        if (qs.scrollHeight > r.height + 2) out.headerIssues.push("QUICK-SEARCH text overflows vertically");
        if (qs.scrollWidth > qs.clientWidth + 1) out.headerIssues.push("QUICK-SEARCH text clipped horizontally");
      }
      // аккаунт-кнопка: переполнение
      const acc = document.querySelector("#account-button") || document.querySelector(".account-button");
      if (acc) { out.account = { w: Math.round(acc.getBoundingClientRect().width), scrollW: acc.scrollWidth, text: (acc.textContent||"").trim().slice(0,24) };
        if (acc.scrollWidth > acc.clientWidth + 1) out.headerIssues.push("ACCOUNT clipped"); }
      // видимая подсказка Ctrl+K в DOM (не title)
      const hints = [...document.querySelectorAll("header *")].filter(el =>
        /Ctrl\+K/.test(el.textContent) && el.children.length === 0);
      out.visibleCtrlK = hints.map(el => el.textContent.trim().slice(0,40));
      return out;
    });
    results[key] = info;
    await page.screenshot({ path: `stage1-${tag}-${path.replace(/[\/.]/g,"_")}.png` });
  }
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify(results, null, 1));
