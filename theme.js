// Apply the saved theme before styles paint; dark is the default. Storage may be disabled.
(() => {
  let theme = 'dark';
  try { let saved = localStorage.getItem('th'); try { const parsed = JSON.parse(saved); if (typeof parsed === 'string') saved = parsed; } catch (e) {} if (['light', 'dark'].includes(saved)) theme = saved; } catch {}
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === 'light' ? '#ffffff' : '#0e1012';
})();
