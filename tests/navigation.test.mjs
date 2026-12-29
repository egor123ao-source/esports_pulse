import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { GAMES, MAIN_GAMES, escapeHTML, icon } from '../app-core.js';

const source = await readFile(new URL('../app.js', import.meta.url), 'utf8');
const start = source.indexOf('function renderGames()');
const end = source.indexOf('function selectGame(', start);
assert.ok(start > 0 && end > start);

function harness() {
  const nodes = new Map(), listeners = new Map(), globalSelections = [];
  function node() {
    return {
      dataset: {}, attributes: {}, value: '', options: [], select: null,
      setAttribute(name, value) { this.attributes[name] = value; },
      getAttribute(name) { return this.attributes[name] ?? null; },
      focus() { this.focused = true; },
      querySelector(selector) { return selector === 'select' ? this.select : null; },
      set innerHTML(html) {
        this.html = html;
        if (html.includes('<select')) {
          this.select = node();
          this.select.options = [...html.matchAll(/<option value="([^"]*)">/g)].map(m => m[1]);
        }
      },
      get innerHTML() { return this.html || ''; },
    };
  }
  const get = selector => { if (!nodes.has(selector)) nodes.set(selector, node()); return nodes.get(selector); };
  const context = vm.createContext({
    $: get, GL: GAMES, MAIN_GAMES, esc: escapeHTML, icon, game: 'all', searchAll: false,
    document: { addEventListener: (event, handler) => listeners.set(event, handler) },
    chips: (selector, options, selected) => globalSelections.push({ selector, options, selected }),
  });
  context.selectGame = next => { context.game = next; context.renderGames(); };
  vm.runInContext(source.slice(start, end), context);
  return { context, get, listeners, globalSelections };
}

test('navigation exposes the supported disciplines through one group of filters', () => {
  const h = harness(); h.context.renderGames();
  const selection = h.globalSelections.at(-1);
  assert.equal(selection.selector, '#global-games');
  assert.deepEqual(selection.options, MAIN_GAMES);
  assert.ok(MAIN_GAMES.length <= GAMES.length, 'the main list is a subset of all disciplines');
  assert.equal(selection.selected, 'all');
  h.context.selectGame('rl');
  assert.equal(h.globalSelections.at(-1).selected, 'rl');
});

test('mobile menu exposes its state and Escape closes it and restores focus', () => {
  const h = harness(), button = h.get('#menu-toggle'), nav = h.get('#main-nav');
  assert.equal(button.getAttribute('aria-expanded'), 'false');
  assert.equal(nav.dataset.open, 'false');
  button.onclick();
  assert.equal(button.getAttribute('aria-expanded'), 'true');
  assert.equal(button.getAttribute('aria-label'), 'Закрыть меню');
  assert.equal(nav.dataset.open, 'true');
  h.listeners.get('keydown')({ key: 'Escape' });
  assert.equal(button.getAttribute('aria-expanded'), 'false');
  assert.equal(button.getAttribute('aria-label'), 'Открыть меню');
  assert.equal(nav.dataset.open, 'false');
  assert.equal(button.focused, true);
});
