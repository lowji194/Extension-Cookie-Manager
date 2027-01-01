'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8');

function cookie(name, overrides = {}) {
  return { name, value: 'synthetic', domain: '.claude.ai', path: '/', storeId: '0',
    hostOnly: false, session: true, secure: true, httpOnly: true, ...overrides };
}
function harness(items, options = {}) {
  const calls = [];
  let handler;
  const ctx = vm.createContext({ URL, chrome: {
    runtime: { id: 'test-extension', onMessage: { addListener(fn) { handler = fn; } } },
    cookies: {
      async getAll(query) {
        calls.push(query);
        if (options.error) throw new Error(options.error);
        assert.equal(query.url, undefined, 'URL query must not exclude partitioned cookies');
        return items.filter(c => (c.storeId === (query.storeId || '0')) &&
          (query.partitionKey || !c.partitionKey));
      },
      async getAllCookieStores() { return [{ id: '0', tabIds: [10] }, { id: '1', tabIds: [20] }]; }
    }
  } });
  vm.runInContext(source, ctx);
  return { ctx, calls, request: req => new Promise(resolve => handler(req, { id: 'test-extension' }, resolve)) };
}
const request = (h, url = 'https://claude.ai/new', tabId = 10) =>
  h.request({ action: 'getCookiesForUrl', url, tabId });

test('collects unpartitioned and Cloudflare partitioned cookies without duplicates', async () => {
  const pk = { topLevelSite: 'https://claude.ai', hasCrossSiteAncestor: false };
  const h = harness([cookie('sessionKey'), cookie('cf_clearance', { partitionKey: pk }), cookie('__cf_bm', { partitionKey: pk })]);
  const r = await request(h);
  assert.equal(r.success, true);
  assert.deepEqual(Array.from(r.cookies, c => c.name), ['sessionKey', 'cf_clearance', '__cf_bm']);
  assert.equal(r.cookies[1].partitionKey.hasCrossSiteAncestor, false);
  assert.equal(h.calls.length, 2);
});
test('keeps same-name cookies on every path and in distinct partitions', async () => {
  const items = [cookie('same'), cookie('same', { path: '/chat' }),
    cookie('same', { partitionKey: { topLevelSite: 'https://claude.ai', hasCrossSiteAncestor: false } }),
    cookie('same', { partitionKey: { topLevelSite: 'https://claude.ai', hasCrossSiteAncestor: true } }),
    cookie('same', { partitionKey: { topLevelSite: 'https://other.test' } })];
  assert.equal((await request(harness(items))).cookies.length, 5);
});
test('filters unrelated domains, child hosts, and host-only parent cookies', async () => {
  const h = harness([cookie('parent'), cookie('exact', { domain: 'app.claude.ai', hostOnly: true }),
    cookie('host-only-parent', { domain: 'claude.ai', hostOnly: true }),
    cookie('child', { domain: '.child.app.claude.ai' }), cookie('suffix', { domain: '.evilclaude.ai' }),
    cookie('unrelated', { domain: '.other.test' })]);
  assert.deepEqual(Array.from((await request(h, 'https://app.claude.ai/')).cookies, c => c.name), ['parent', 'exact']);
});
test('uses the selected tab cookie store, including private/container tabs', async () => {
  const h = harness([cookie('normal'), cookie('private', { storeId: '1' })]);
  assert.deepEqual(Array.from((await request(h, undefined, 20)).cookies, c => c.name), ['private']);
  assert.ok(h.calls.every(q => q.storeId === '1'));
});
test('missing tab store reports failure instead of reading a different store', async () => {
  const h = harness([]);
  assert.equal((await request(h, undefined, 999)).success, false);
  assert.equal(h.calls.length, 0);
});
test('legacy caller without tabId uses current execution store', async () => {
  const r = await harness([cookie('regular')]).request({ action: 'getCookiesForUrl', url: 'https://claude.ai/' });
  assert.equal(r.cookies.length, 1);
});
test('backup also includes partitioned cookies and removes expired cookies', async () => {
  const h = harness([cookie('normal'), cookie('partitioned', { partitionKey: { topLevelSite: 'https://claude.ai' } }),
    cookie('expired', { session: false, expirationDate: 1 })]);
  const r = await h.request({ action: 'getAllCookies' });
  assert.equal(r.cookies.length, 2);
  assert.equal(r.partitioned, 1);
});
test('browser errors are visible instead of returning an incomplete success', async () => {
  const r = await request(harness([], { error: 'Permission denied' }));
  assert.equal(r.success, false);
  assert.equal(r.error, 'Permission denied');
});
test('rejects unsupported URLs without accessing cookies', async () => {
  const h = harness([]);
  assert.equal((await request(h, 'chrome://extensions/')).success, false);
  assert.equal(h.calls.length, 0);
});
test('identity cannot collide when names contain delimiter characters', () => {
  const { ctx } = harness([]);
  assert.notEqual(ctx.cookieIdentityKey(cookie('a|b', { domain: 'c' })), ctx.cookieIdentityKey(cookie('a', { domain: 'b|c' })));
});
test('popup forwards tabId in all four collection call sites', () => {
  const popup = fs.readFileSync(path.join(__dirname, '..', 'popup.js'), 'utf8');
  assert.equal((popup.match(/action: 'getCookiesForUrl', url: activeTab.url, tabId: activeTab.tabId/g) || []).length, 4);
});
