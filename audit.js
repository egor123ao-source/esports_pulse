
async page => {
  const pages = ['index.html', 'players.html', 'calendar.html', 'matches.html'];
  const viewports = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'mobile', width: 390, height: 844 },
  ];
  const out = [];
  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const p of pages) {
      await page.goto('http://localhost:4173/' + p, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(1200);
      const audit = await page.evaluate(() => {
        const res = { overlaps: [], headerText: null, quickSearch: null };
        const header = document.querySelector('.site-header, header');
        res.headerText = header ? header.innerText.replace(/\s+/g, ' ').trim().slice(0, 160) : null;
        // header interactive elements overlap check
        const sel = ['.header-actions', '#quick-search', '.header-inner', '.brand, .site-header .brand', '.nav-toggle', '#theme-toggle', '.account-btn, #account-btn, .header-login'];
        const boxes = [];
        for (const s of sel) {
          const el = document.querySelector(s);
          if (el) { const r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0) boxes.push({ s, r: { x: r.x, y: r.y, w: r.width, h: r.height } }); }
        }
        // pairwise overlap between quick-search and other header controls
        const qs = document.querySelector('#quick-search');
        if (qs) {
          const qsr = qs.getBoundingClientRect();
          res.quickSearch = { text: qs.innerText.trim(), w: Math.round(qsr.width), h: Math.round(qsr.height), x: Math.round(qsr.x) };
          for (const b of boxes) {
            if (b.s === '#quick-search') continue;
            const ox = Math.min(qsr.right, b.r.x + b.r.w) - Math.max(qsr.x, b.r.x);
            const oy = Math.min(qsr.bottom, b.r.y + b.r.h) - Math.max(qsr.y, b.r.y);
            if (ox > 2 && oy > 2) res.overlaps.push('quick-search <-> ' + b.s);
          }
          // document overflow
        }
        res.docOverflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        // header children overlapping each other
        if (header) {
          const kids = [...header.querySelectorAll('a, button, .brand, nav')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
          for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
            const a = kids[i].getBoundingClientRect(), b = kids[j].getBoundingClientRect();
            const ox = Math.min(a.right, b.right) - Math.max(a.x, b.x);
            const oy = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y);
            if (ox > 2 && oy > 2 && !kids[i].contains(kids[j]) && !kids[j].contains(kids[i])) {
              res.overlaps.push(`${kids[i].tagName}.${kids[i].className || kids[i].id} <-> ${kids[j].tagName}.${kids[j].className || kids[j].id}`);
            }
          }
        }
        res.overlaps = [...new Set(res.overlaps)];
        return res;
      });
      out.push({ vp: vp.name, page: p, ...audit });
    }
  }
  return out;
}
