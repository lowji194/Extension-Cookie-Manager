'use strict';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (sender && sender.id && sender.id !== chrome.runtime.id) return false;
  if (!req || typeof req.action !== 'string') return false;

  if (req.action.startsWith('github')) {
    githubDispatch(req).then(sendResponse, e => sendResponse({ success: false, error: githubSafeError(e) }));
    return true;
  }

  switch (req.action) {
    case 'getActiveTab':
      getActiveTab(sendResponse);
      return true;
    case 'getAllCookies':
      getAllBackupCookies(sendResponse);
      return true;
    case 'getCookiesForUrl':
      getCookiesForUrl(req.url, sendResponse, req.tabId);
      return true;
    case 'saveCookies':
      saveCookies(req.label, req.origin, req.cookies, sendResponse);
      return true;
    case 'getSavedAll':
      getSavedAll(sendResponse);
      return true;
    case 'restoreCookies':
      restoreCookies(req.cookies, sendResponse);
      return true;
    case 'deleteSnapshot':
      deleteSnapshot(req.key, sendResponse);
      return true;
    case 'deleteCookie':
      deleteCookie(req, sendResponse);
      return true;
    case 'logoutCookies':
      logoutCookies(req.cookies, sendResponse);
      return true;
    case 'encryptBackupWithSavedPassword':
      encryptBackupWithSavedPassword(req.payload).then(sendResponse, e => sendResponse({ success: false, error: githubSafeError(e) }));
      return true;
    default:
      return false;
  }
});

function isValidHttpOrigin(origin) {
  if (typeof origin !== 'string' || !origin) return false;
  try {
    const u = new URL(origin);
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.origin === origin;
  } catch {
    return false;
  }
}

function isValidHttpUrl(urlStr) {
  if (typeof urlStr !== 'string' || !urlStr) return false;
  try {
    const u = new URL(urlStr);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizePartitionKey(partitionKey) {
  if (!partitionKey || typeof partitionKey !== 'object') return undefined;
  if (typeof partitionKey.topLevelSite !== 'string' || !partitionKey.topLevelSite) return undefined;
  const out = { topLevelSite: partitionKey.topLevelSite };
  if (typeof partitionKey.hasCrossSiteAncestor === 'boolean') {
    out.hasCrossSiteAncestor = partitionKey.hasCrossSiteAncestor;
  }
  return out;
}

function buildCookieUrl(c) {
  const rawDomain = typeof c.domain === 'string' ? c.domain.trim() : '';
  if (!rawDomain) throw new Error('Missing cookie domain');
  const base = rawDomain.startsWith('.') ? rawDomain.slice(1) : rawDomain;
  if (!base || /[\s/\\?#]/.test(base)) throw new Error('Invalid cookie domain');
  const path = typeof c.path === 'string' && c.path.startsWith('/') ? c.path : '/';
  const scheme = c.secure ? 'https://' : 'http://';
  return { url: scheme + base + path, path };
}

function buildCookieDetails(c, expirationOverride = null) {
  if (!c || typeof c !== 'object') throw new Error('Invalid cookie object');
  const name = typeof c.name === 'string' ? c.name : '';
  if (!name) throw new Error('Missing cookie name');
  const value = typeof c.value === 'string' ? c.value : String(c.value ?? '');
  const { url, path } = buildCookieUrl(c);

  const det = {
    url,
    name,
    value,
    path,
    secure: !!c.secure,
    httpOnly: !!c.httpOnly,
    sameSite: ['no_restriction', 'lax', 'strict', 'unspecified'].includes(c.sameSite)
      ? c.sameSite
      : 'unspecified'
  };

  // Host-only and __Host- cookies must not include a Domain attribute.
  if (!c.hostOnly && !name.startsWith('__Host-')) {
    det.domain = c.domain.trim();
  }
  if (c.storeId !== undefined && c.storeId !== null && c.storeId !== '') {
    det.storeId = String(c.storeId);
  }
  const pk = normalizePartitionKey(c.partitionKey);
  if (pk) det.partitionKey = pk;

  if (expirationOverride !== null) {
    det.expirationDate = expirationOverride;
  } else if (!c.session && typeof c.expirationDate === 'number' && Number.isFinite(c.expirationDate)) {
    det.expirationDate = c.expirationDate;
  }

  return det;
}

function buildRemoveDetails(c) {
  const { url } = buildCookieUrl(c);
  const details = { url, name: String(c.name) };
  if (c.storeId !== undefined && c.storeId !== null && c.storeId !== '') {
    details.storeId = String(c.storeId);
  }
  const pk = normalizePartitionKey(c.partitionKey);
  if (pk) details.partitionKey = pk;
  return details;
}

function cookieIdentityKey(c) {
  const pk = c.partitionKey ? JSON.stringify(normalizePartitionKey(c.partitionKey) || '') : '';
  return JSON.stringify([c.name, c.domain, c.path || '/', c.storeId ?? '', pk, c.firstPartyDomain || '']);
}

function uniqueCookies(cookies) {
  const seen = new Set();
  return cookies.filter(c => {
    const key = cookieIdentityKey(c);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function readAllCookiePartitions(details = {}) {
  // Do not pass `url`: Chromium's URL query can omit partitioned cookies.
  // An empty partitionKey selects every partition, including in Firefox.
  // Also query the default partition explicitly for cross-browser consistency.
  const [regular, allPartitions] = await Promise.all([
    chrome.cookies.getAll(details),
    chrome.cookies.getAll({ ...details, partitionKey: {} })
  ]);
  return uniqueCookies([...regular, ...allPartitions]);
}

async function cookieStoreForTab(tabId) {
  if (!Number.isInteger(tabId)) return undefined;
  const stores = await chrome.cookies.getAllCookieStores();
  const store = stores.find(s => s.tabIds.includes(tabId));
  if (!store) throw new Error('Unable to detect cookie store for this tab');
  return store.id;
}

function cookieMatchesHostname(cookie, hostname) {
  const domain = cookie.domain.replace(/^\./, '').toLowerCase();
  return hostname === domain || (!cookie.hostOnly && hostname.endsWith('.' + domain));
}

async function getActiveTab(cb) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url) {
      cb({ success: false, error: 'Unable to detect active tab' });
      return;
    }
    const url = new URL(tab.url);
    const isHttp = url.protocol === 'http:' || url.protocol === 'https:';
    cb({
      success: true,
      tabId: tab.id,
      url: tab.url,
      origin: isHttp ? url.origin : '',
      hostname: isHttp ? url.hostname : url.protocol.replace(':', ''),
      title: tab.title || '',
      isSupportedSite: isHttp
    });
  } catch (e) {
    cb({ success: false, error: e.message });
  }
}

async function getAllBackupCookies(cb) {
  try {
    const all = await readAllCookiePartitions();
    const now = Date.now() / 1000;
    const cookies = all.filter(c => c.session || !c.expirationDate || c.expirationDate > now);
    cb({
      success: true,
      cookies,
      total: all.length,
      persistent: cookies.filter(c => !c.session).length,
      session: cookies.filter(c => c.session).length,
      partitioned: cookies.filter(c => !!c.partitionKey).length
    });
  } catch (e) {
    cb({ success: false, error: e.message });
  }
}

async function getCookiesForUrl(url, cb, tabId) {
  try {
    if (!isValidHttpUrl(url)) {
      cb({ success: false, error: 'Only HTTP/HTTPS URLs are supported' });
      return;
    }
    const hostname = new URL(url).hostname.toLowerCase();
    const storeId = await cookieStoreForTab(tabId);
    const cookies = await readAllCookiePartitions(storeId === undefined ? {} : { storeId });
    // This is a site inventory, not the Cookie header for one request path.
    // Retain every path and partition belonging to this host or a parent domain.
    cb({ success: true, cookies: cookies.filter(c => cookieMatchesHostname(c, hostname)) });
  } catch (e) {
    cb({ success: false, error: e.message });
  }
}

async function saveCookies(label, origin, cookies, cb) {
  try {
    const cleanLabel = typeof label === 'string' ? label.trim() : '';
    if (!cleanLabel) throw new Error('Snapshot name is required');
    if (!isValidHttpOrigin(origin)) throw new Error('Invalid website origin');
    if (!Array.isArray(cookies)) throw new Error('Cookies payload must be an array');

    const key = origin + '::' + cleanLabel;
    if (FORBIDDEN_KEYS.has(key) || FORBIDDEN_KEYS.has(cleanLabel)) {
      throw new Error('Invalid snapshot name');
    }

    const res = await chrome.storage.local.get('snapshots');
    const snapshots = Object.assign(Object.create(null), res.snapshots || {});

    snapshots[key] = {
      key,
      label: cleanLabel,
      origin,
      cookies,
      savedAt: new Date().toISOString(),
      count: cookies.length
    };

    await chrome.storage.local.set({ snapshots: { ...snapshots } });
    cb({ success: true, key });
  } catch (e) {
    cb({ success: false, error: e.message });
  }
}

async function getSavedAll(cb) {
  try {
    const res = await chrome.storage.local.get('snapshots');
    cb({ success: true, snapshots: res.snapshots || {} });
  } catch (e) {
    cb({ success: false, error: e.message });
  }
}

async function restoreCookies(cookies, cb) {
  try {
    if (!Array.isArray(cookies)) throw new Error('Cookies payload must be an array');
    let ok = 0;
    let fail = 0;
    const failures = [];

    for (const c of cookies) {
      try {
        const det = buildCookieDetails(c);
        const restored = await chrome.cookies.set(det);
        if (!restored) throw new Error('Browser rejected or omitted cookie');
        ok++;
      } catch (e) {
        fail++;
        if (failures.length < 100) {
          failures.push({
            name: c && c.name ? String(c.name) : '',
            domain: c && c.domain ? String(c.domain) : '',
            path: c && c.path ? String(c.path) : '/',
            storeId: c && c.storeId !== undefined ? c.storeId : '',
            partitioned: !!(c && c.partitionKey),
            error: e && e.message ? e.message : String(e)
          });
        }
      }
    }

    cb({ success: true, restored: ok, failed: fail, failures });
  } catch (e) {
    cb({ success: false, error: e.message });
  }
}

async function deleteSnapshot(key, cb) {
  try {
    if (typeof key !== 'string' || !key || FORBIDDEN_KEYS.has(key)) {
      throw new Error('Invalid snapshot key');
    }
    const res = await chrome.storage.local.get('snapshots');
    const snapshots = Object.assign(Object.create(null), res.snapshots || {});
    delete snapshots[key];
    await chrome.storage.local.set({ snapshots: { ...snapshots } });
    cb({ success: true });
  } catch (e) {
    cb({ success: false, error: e.message });
  }
}

async function deleteCookie(req, cb) {
  try {
    // Prefer exact cookie deletion when full cookie attributes are provided.
    if (req.cookie && typeof req.cookie === 'object' && req.cookie.name && req.cookie.domain) {
      const details = buildRemoveDetails(req.cookie);
      const removed = await chrome.cookies.remove(details);
      if (!removed) {
        // Fallback: expire the cookie explicitly if remove returned null.
        const pastTime = Math.floor(Date.now() / 1000) - 1;
        await chrome.cookies.set(buildCookieDetails(req.cookie, pastTime));
      }
      cb({ success: true });
      return;
    }

    const { cookieName: name, url } = req;
    if (!name || !isValidHttpUrl(url)) throw new Error('Invalid cookie delete request');
    const cookies = await chrome.cookies.getAll({ url, name });
    for (const c of cookies) {
      await chrome.cookies.remove(buildRemoveDetails(c));
    }
    cb({ success: true });
  } catch (e) {
    cb({ success: false, error: e.message });
  }
}

async function logoutCookies(cookies, cb) {
  try {
    if (!Array.isArray(cookies)) throw new Error('Cookies payload must be an array');
    let expired = 0;
    let fail = 0;
    const pastTime = Math.floor(Date.now() / 1000) - 1;

    for (const c of cookies) {
      try {
        const removed = await chrome.cookies.remove(buildRemoveDetails(c));
        if (!removed) {
          await chrome.cookies.set(buildCookieDetails(c, pastTime));
        }
        expired++;
      } catch {
        fail++;
      }
    }

    cb({ success: true, expired, failed: fail });
  } catch (e) {
    cb({ success: false, error: e.message });
  }
}

// Optional encrypted GitHub backup. Use this extension's own OAuth App client ID.
const GITHUB_OAUTH_CLIENT_ID = 'Ov23lismbxMboPNtYDWz';
const GITHUB_SYNC_FILE = 'cookie-manager-backup.enc.json';
const GITHUB_SYNC_DEFAULTS = Object.freeze({autoSync:false, includeAllBrowserCookies:false,
  gistId:'', lastSyncAt:'', lastRemoteAt:'', lastRemoteVersion:'', lastHash:'', dirty:false, localChangedAt:'', remoteNewer:false, lastError:''});
let githubPassword = '';
let githubEpoch = 0;
let githubBusy = false;
let githubPollBusy = false;
let githubDebounce = null;
let githubLoginTimer = null;
let githubBadgeTimer = null;
let githubBadgeState = '';
let githubLoginNetworkErrors = 0;
let githubSnapshotRevision = 0;
const githubRequests = new Set();

function githubSetBadge(text, color, clearAfterMs = 0) {
  if (githubBadgeTimer) {
    clearTimeout(githubBadgeTimer);
    githubBadgeTimer = null;
  }
  githubBadgeState = text === '...' ? 'waiting' : text === 'OK' ? 'ok' : '';
  if (!chrome.action || typeof chrome.action.setBadgeText !== 'function') return;
  try {
    const p1 = chrome.action.setBadgeText({ text: text || '' });
    if (p1 && typeof p1.catch === 'function') p1.catch(() => {});
    if (color && typeof chrome.action.setBadgeBackgroundColor === 'function') {
      const p2 = chrome.action.setBadgeBackgroundColor({ color });
      if (p2 && typeof p2.catch === 'function') p2.catch(() => {});
    }
  } catch {}
  if (clearAfterMs > 0) {
    githubBadgeTimer = setTimeout(() => {
      githubBadgeTimer = null;
      githubSetBadge('');
    }, clearAfterMs);
  }
}

function githubClearLoginTimer() {
  if (githubLoginTimer) {
    clearTimeout(githubLoginTimer);
    githubLoginTimer = null;
  }
}

function githubSafeError(e) {
  const code = e && e.message;
  return typeof code === 'string' && /^GITHUB_[A-Z_]+$/.test(code) ? code : 'GITHUB_FAILED';
}
function githubAssertEpoch(epoch) {
  if (epoch !== githubEpoch) throw new Error('GITHUB_CANCELLED');
}
async function githubSettings() {
  const stored = await chrome.storage.local.get('githubSync');
  return {...GITHUB_SYNC_DEFAULTS, ...(stored.githubSync || {})};
}
async function githubSaveSettings(changes) {
  const state = {...await githubSettings(), ...changes};
  await chrome.storage.local.set({githubSync:state});
  return state;
}
async function githubSessionGet(key) {
  if (!chrome.storage.session) return undefined;
  return (await chrome.storage.session.get(key))[key];
}
async function githubSessionRemove(keys) {
  if (chrome.storage.session) await chrome.storage.session.remove(keys);
}
async function githubGetPassword(explicit) {
  return typeof explicit === 'string' && explicit ? explicit : githubPassword || await githubSessionGet('githubSyncPassword') || '';
}
async function githubRequireConsent() {
  const manifest = chrome.runtime.getManifest ? chrome.runtime.getManifest() : {};
  const categories = manifest.browser_specific_settings?.gecko?.data_collection_permissions?.optional;
  if (categories?.length) {
    if (!chrome.permissions || !await chrome.permissions.contains({data_collection:categories})) {
      throw new Error('GITHUB_CONSENT_REQUIRED');
    }
  }
}
async function githubGetState(clearOkBadge = false) {
  if (clearOkBadge && githubBadgeState === 'ok') githubSetBadge('');
  await githubResumePendingLogin();
  const {githubAuth} = await chrome.storage.local.get('githubAuth');
  const settings = await githubSettings();
  const device = await githubSessionGet('githubDevice');
  return {connected:!!githubAuth?.accessToken, username:githubAuth?.username || '', configured:!!GITHUB_OAUTH_CLIENT_ID,
    autoSync:!!settings.autoSync, includeAllBrowserCookies:!!settings.includeAllBrowserCookies,
    gistId:settings.gistId, gistUrl:settings.gistId ? 'https://gist.github.com/' + settings.gistId : '',
    lastSyncAt:settings.lastSyncAt, hasPassword:!!await githubGetPassword(), remoteNewer:!!settings.remoteNewer,
    lastError:settings.lastError, busy:githubBusy,
    device:device ? {userCode:device.userCode, verificationUri:device.verificationUri, interval:device.interval,
      nextPollAt:device.nextPollAt, expiresAt:device.expiresAt} : null};
}
function githubAllowedUrl(address) {
  const u = new URL(address);
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return false;
  return u.hostname === 'api.github.com' ||
    (u.hostname === 'github.com' && ['/login/device/code','/login/oauth/access_token'].includes(u.pathname)) ||
    (u.hostname === 'gist.githubusercontent.com' && /^\/[^/]+\/[a-f0-9]+\/raw(?:\/|$)/i.test(u.pathname));
}
async function githubFetch(address, options = {}, epoch = githubEpoch) {
  githubAssertEpoch(epoch);
  await githubRequireConsent();
  githubAssertEpoch(epoch);
  if (!githubAllowedUrl(address)) throw new Error('GITHUB_UNSAFE_URL');
  const controller = new AbortController();
  githubRequests.add(controller);
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(address, {...options, credentials:'omit', cache:'no-store', redirect:'error', signal:controller.signal});
    githubAssertEpoch(epoch);
    if (response.status === 401) {
      await githubClearConnection(true);
      throw new Error('GITHUB_AUTH_EXPIRED');
    }
    return response;
  } catch (e) {
    if (epoch !== githubEpoch && e.message !== 'GITHUB_AUTH_EXPIRED') throw new Error('GITHUB_CANCELLED');
    if (e.message?.startsWith('GITHUB_')) throw e;
    throw new Error('GITHUB_NETWORK_ERROR');
  } finally {
    clearTimeout(timeout);
    githubRequests.delete(controller);
  }
}
async function githubJson(address, options, epoch) {
  const response = await githubFetch(address, options, epoch);
  if (!response.ok) throw new Error(response.status === 404 ? 'GITHUB_NOT_FOUND' : 'GITHUB_API_ERROR');
  try { return await response.json(); } catch { throw new Error('GITHUB_INVALID_RESPONSE'); }
}
async function githubAuthHeaders() {
  const {githubAuth} = await chrome.storage.local.get('githubAuth');
  if (!githubAuth?.accessToken) throw new Error('GITHUB_NOT_CONNECTED');
  return {Authorization:'Bearer ' + githubAuth.accessToken, Accept:'application/vnd.github+json', 'Content-Type':'application/json'};
}
async function githubClearConnection(expired = false, disconnectOnly = false) {
  ++githubEpoch;
  githubClearLoginTimer();
  githubLoginNetworkErrors = 0;
  githubSetBadge('');
  if (githubDebounce) clearTimeout(githubDebounce);
  githubDebounce = null;
  githubPassword = '';
  for (const controller of githubRequests) controller.abort();
  await githubSessionRemove(['githubSyncPassword','githubDevice']);
  if (!disconnectOnly) await chrome.storage.local.remove('githubAuth');
  await chrome.storage.local.set({githubSync:{...GITHUB_SYNC_DEFAULTS, lastError:expired ? 'GITHUB_AUTH_EXPIRED' : ''}});
}
function githubScheduleLoginPoll(nextPollAt) {
  githubClearLoginTimer();
  const remaining = (Number(nextPollAt) || (Date.now() + 5000)) - Date.now();
  // Chunk waits at 20s so the MV3 service worker wakes before idle timeout without polling GitHub early.
  const delay = Math.max(250, Math.min(remaining, 20000));
  githubLoginTimer = setTimeout(() => {
    githubLoginTimer = null;
    githubRunLoginPollTick().catch(() => {});
  }, delay);
}
async function githubRunLoginPollTick() {
  const epoch = githubEpoch;
  if (githubPollBusy) {
    const device = await githubSessionGet('githubDevice');
    if (device && epoch === githubEpoch && Date.now() < device.expiresAt) {
      githubScheduleLoginPoll(Date.now() + 1000);
    }
    return;
  }
  try {
    await githubPollLogin();
  } catch (e) {
    if (epoch !== githubEpoch) return;
    const code = githubSafeError(e);
    if (code === 'GITHUB_BUSY') {
      const device = await githubSessionGet('githubDevice');
      if (device && Date.now() < device.expiresAt) githubScheduleLoginPoll(Date.now() + 1000);
      return;
    }
    if (code === 'GITHUB_NETWORK_ERROR') {
      const device = await githubSessionGet('githubDevice');
      if (device && Date.now() < device.expiresAt && ++githubLoginNetworkErrors <= 12) {
        const nextPollAt = Date.now() + Math.max(5, Number(device.interval) || 5) * 1000;
        device.nextPollAt = nextPollAt;
        await chrome.storage.session.set({githubDevice:device});
        await githubSaveSettings({lastError:code});
        githubScheduleLoginPoll(nextPollAt);
        return;
      }
      await githubSessionRemove('githubDevice');
    }
    githubLoginNetworkErrors = 0;
    githubClearLoginTimer();
    githubSetBadge('');
    if (code !== 'GITHUB_CANCELLED') {
      await githubSaveSettings({lastError:code});
    }
  }
}
async function githubResumePendingLogin() {
  if (githubLoginTimer || githubPollBusy) return;
  const epoch = githubEpoch;
  const device = await githubSessionGet('githubDevice');
  if (epoch !== githubEpoch) return;
  if (!device) {
    if (githubBadgeState === 'waiting') githubSetBadge('');
    return;
  }
  if (Date.now() >= device.expiresAt) {
    await githubSessionRemove('githubDevice');
    githubSetBadge('');
    await githubSaveSettings({lastError:'GITHUB_DEVICE_EXPIRED'});
    return;
  }
  githubSetBadge('...', '#d97706');
  if (!githubLoginTimer && !githubPollBusy) githubScheduleLoginPoll(device.nextPollAt);
}
async function githubStartLogin() {
  if (!GITHUB_OAUTH_CLIENT_ID) throw new Error('GITHUB_CLIENT_NOT_CONFIGURED');
  if (!chrome.storage.session) throw new Error('GITHUB_SESSION_UNAVAILABLE');
  githubClearLoginTimer();
  githubLoginNetworkErrors = 0;
  const epoch = githubEpoch;
  const result = await githubJson('https://github.com/login/device/code', {
    method:'POST', headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({client_id:GITHUB_OAUTH_CLIENT_ID,scope:'gist'}).toString()
  }, epoch);
  githubAssertEpoch(epoch);
  if (!result.device_code || !result.user_code || result.error) throw new Error('GITHUB_DEVICE_ERROR');
  if (result.verification_uri !== 'https://github.com/login/device') throw new Error('GITHUB_UNSAFE_URL');
  const interval = Math.max(5, Number(result.interval) || 5);
  const device = {deviceCode:result.device_code,userCode:result.user_code,verificationUri:result.verification_uri,
    interval,nextPollAt:Date.now() + interval * 1000, expiresAt:Date.now() + Math.min(Number(result.expires_in) || 900,1800) * 1000};
  await chrome.storage.session.set({githubDevice:device});
  if(epoch!==githubEpoch){await githubSessionRemove('githubDevice');githubClearLoginTimer();githubSetBadge('');throw new Error('GITHUB_CANCELLED');}
  githubSetBadge('...', '#d97706');
  githubScheduleLoginPoll(device.nextPollAt);
}
async function githubPollLogin() {
  if (githubPollBusy) throw new Error('GITHUB_BUSY');
  githubClearLoginTimer();
  githubPollBusy = true;
  const epoch = githubEpoch;
  try {
    const device = await githubSessionGet('githubDevice');
    if (!device) {
      if (githubBadgeState === 'waiting') githubSetBadge('');
      throw new Error('GITHUB_DEVICE_EXPIRED');
    }
    if (Date.now() >= device.expiresAt) {
      await githubSessionRemove('githubDevice');
      githubSetBadge('');
      throw new Error('GITHUB_DEVICE_EXPIRED');
    }
    if (Date.now() < device.nextPollAt) {
      githubScheduleLoginPoll(device.nextPollAt);
      return;
    }
    const result = await githubJson('https://github.com/login/oauth/access_token', {
      method:'POST', headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({client_id:GITHUB_OAUTH_CLIENT_ID,device_code:device.deviceCode,
        grant_type:'urn:ietf:params:oauth:grant-type:device_code'}).toString()
    },epoch);
    githubAssertEpoch(epoch);
    if (result.access_token) {
      const user = await githubJson('https://api.github.com/user', {headers:{Authorization:'Bearer ' + result.access_token,Accept:'application/vnd.github+json'}},epoch);
      githubAssertEpoch(epoch);
      if (typeof user.login !== 'string' || !user.login) throw new Error('GITHUB_INVALID_RESPONSE');
      await chrome.storage.local.set({githubAuth:{accessToken:result.access_token, username:user.login}});
      // Clear again if sign-out raced with the storage write.
      if (epoch !== githubEpoch) { await chrome.storage.local.remove('githubAuth'); throw new Error('GITHUB_CANCELLED'); }
      await githubSessionRemove('githubDevice');
      githubLoginNetworkErrors = 0;
      githubSetBadge('OK', '#16a34a', 6000);
      await githubSaveSettings({lastError:''});
      try {
        await githubFindRemoteGist(epoch);
      } catch (e) {
        if (epoch !== githubEpoch) throw e;
        await githubSaveSettings({lastError:githubSafeError(e)});
      }
      return;
    }
    if (result.error === 'authorization_pending' || result.error === 'slow_down') {
      githubLoginNetworkErrors = 0;
      if (result.error === 'slow_down') device.interval += 5;
      device.nextPollAt = Date.now() + device.interval * 1000;
      githubAssertEpoch(epoch);
      await chrome.storage.session.set({githubDevice:device});
      const currentSettings = await githubSettings();
      if (currentSettings.lastError === 'GITHUB_NETWORK_ERROR') await githubSaveSettings({lastError:''});
      githubScheduleLoginPoll(device.nextPollAt);
      return;
    }
    await githubSessionRemove('githubDevice');
    githubLoginNetworkErrors = 0;
    githubSetBadge('');
    throw new Error(result.error === 'access_denied' ? 'GITHUB_ACCESS_DENIED' :
      result.error === 'expired_token' ? 'GITHUB_DEVICE_EXPIRED' : 'GITHUB_DEVICE_ERROR');
  } finally { githubPollBusy = false; }
}
function githubCleanCookie(c) {
  if (!c || typeof c !== 'object' || typeof c.name !== 'string' || !c.name || typeof c.domain !== 'string') return null;
  const out = {};
  for (const key of ['name','value','domain','path','secure','httpOnly','sameSite','session','expirationDate','hostOnly','storeId','firstPartyDomain']) {
    if (['string','boolean','number'].includes(typeof c[key])) out[key] = c[key];
  }
  const pk = normalizePartitionKey(c.partitionKey);
  if (pk) out.partitionKey = pk;
  return out;
}
function githubCleanSnapshots(raw) {
  const snapshots = Object.create(null);
  if (!raw || typeof raw !== 'object') return snapshots;
  for (const s of Object.values(raw)) {
    if (!s || typeof s !== 'object' || !isValidHttpOrigin(s.origin) || typeof s.label !== 'string' || !s.label.trim() || FORBIDDEN_KEYS.has(s.label) || !Array.isArray(s.cookies)) continue;
    const key = s.origin + '::' + s.label;
    snapshots[key] = {key,label:s.label,origin:s.origin,cookies:s.cookies.map(githubCleanCookie).filter(Boolean),
      savedAt:typeof s.savedAt === 'string' && Number.isFinite(Date.parse(s.savedAt)) ? s.savedAt : new Date(0).toISOString()};
    if (typeof s.restoredAt === 'string' && Number.isFinite(Date.parse(s.restoredAt))) snapshots[key].restoredAt = s.restoredAt;
    snapshots[key].count = snapshots[key].cookies.length;
  }
  return snapshots;
}
function githubStable(value) {
  if (Array.isArray(value)) return '[' + value.map(githubStable).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+githubStable(value[k])).join(',') + '}';
  return JSON.stringify(value);
}
async function githubPayload(settings) {
  const {snapshots} = await chrome.storage.local.get('snapshots');
  const payload = {magic:'CMGISTPAYLOAD1',version:1,snapshots:githubCleanSnapshots(snapshots)};
  if (settings.includeAllBrowserCookies) payload.browserCookies = (await readAllCookiePartitions()).map(githubCleanCookie).filter(Boolean);
  return payload;
}
function githubBase64(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}
function githubDecode(text) {
  if (typeof text !== 'string' || text.length > 70 * 1024 * 1024 || !/^[A-Za-z0-9+/]*={0,2}$/.test(text) || text.length % 4) throw new Error('GITHUB_INVALID_BACKUP');
  try { return Uint8Array.from(atob(text), c=>c.charCodeAt(0)); } catch { throw new Error('GITHUB_INVALID_BACKUP'); }
}
async function githubDerive(password, salt, usages) {
  const key = await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},key,{name:'AES-GCM',length:256},false,usages);
}
async function githubEncrypt(payload, password) {
  if (typeof password !== 'string' || password.length < 8) throw new Error('GITHUB_PASSWORD_REQUIRED');
  let bytes = new TextEncoder().encode(githubStable(payload));
  if (bytes.length > 50 * 1024 * 1024) throw new Error('GITHUB_BACKUP_TOO_LARGE');
  let compressed = false;
  if (typeof CompressionStream === 'function') {
    bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    compressed = true;
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const envelope = {magic:'CMGIST1',version:1,compressed,kdf:'PBKDF2-SHA256',iterations:310000,cipher:'AES-256-GCM',
    salt:githubBase64(salt),iv:githubBase64(iv),updatedAt:new Date().toISOString()};
  const key = await githubDerive(password,salt,['encrypt']);
  const aad = new TextEncoder().encode(githubStable(envelope));
  envelope.data = githubBase64(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,bytes)));
  return envelope;
}
async function githubDecrypt(envelope, password) {
  if (!envelope || envelope.magic !== 'CMGIST1' || envelope.version !== 1 || envelope.kdf !== 'PBKDF2-SHA256' || envelope.iterations !== 310000 || envelope.cipher !== 'AES-256-GCM' || typeof envelope.compressed !== 'boolean' || typeof envelope.updatedAt !== 'string' || !Number.isFinite(Date.parse(envelope.updatedAt))) throw new Error('GITHUB_INVALID_BACKUP');
  const salt = githubDecode(envelope.salt), iv = githubDecode(envelope.iv), data = githubDecode(envelope.data);
  if (salt.length !== 16 || iv.length !== 12 || data.length < 16) throw new Error('GITHUB_INVALID_BACKUP');
  const header = {magic:envelope.magic,version:envelope.version,compressed:envelope.compressed,kdf:envelope.kdf,iterations:envelope.iterations,cipher:envelope.cipher,salt:envelope.salt,iv:envelope.iv,updatedAt:envelope.updatedAt};
  let bytes;
  try {
    const key = await githubDerive(password,salt,['decrypt']);
    bytes = new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(githubStable(header))},key,data));
  } catch { throw new Error('GITHUB_DECRYPT_FAILED'); }
  if (envelope.compressed) {
    if (typeof DecompressionStream !== 'function') throw new Error('GITHUB_COMPRESSION_UNAVAILABLE');
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const chunks = []; let size = 0;
    try {
      while (true) { const part=await reader.read(); if(part.done)break; size+=part.value.length;
        if(size>50*1024*1024) {await reader.cancel();throw new Error('GITHUB_BACKUP_TOO_LARGE');} chunks.push(part.value); }
      bytes = new Uint8Array(size); let offset=0; for(const part of chunks){bytes.set(part,offset);offset+=part.length;}
    } catch(e) { if(e.message?.startsWith('GITHUB_'))throw e; throw new Error('GITHUB_INVALID_BACKUP'); }
  }
  try {
    const payload = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    if(payload.magic!=='CMGISTPAYLOAD1'||payload.version!==1||!payload.snapshots||typeof payload.snapshots!=='object')throw new Error();
    return {magic:'CMGISTPAYLOAD1',version:1,snapshots:githubCleanSnapshots(payload.snapshots),
      ...(Array.isArray(payload.browserCookies)?{browserCookies:payload.browserCookies.map(githubCleanCookie).filter(Boolean)}:{})};
  } catch { throw new Error('GITHUB_INVALID_BACKUP'); }
}
async function githubHash(payload) {
  return githubBase64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(githubStable(payload)))));
}
function githubValidateGistId(value) {
  if (typeof value !== 'string' || !/^[a-f0-9]{5,64}$/i.test(value)) throw new Error('GITHUB_INVALID_GIST');
  return value;
}
async function githubReadGist(id, epoch) {
  return githubJson('https://api.github.com/gists/'+githubValidateGistId(id),{headers:await githubAuthHeaders()},epoch);
}
function githubValidateGist(gist) {
  if (!gist || gist.public !== false || !gist.files || !gist.files[GITHUB_SYNC_FILE] || Object.keys(gist.files).length !== 1) throw new Error('GITHUB_INVALID_GIST');
  if (!Number.isFinite(Date.parse(gist.updated_at))) throw new Error('GITHUB_INVALID_RESPONSE');
}
async function githubFindRemoteGist(epoch = githubEpoch) {
  const settings = await githubSettings();
  if (settings.gistId) {
    try {
      const gist = await githubReadGist(settings.gistId, epoch);
      githubValidateGist(gist);
      return gist;
    } catch (e) {
      if (e.message !== 'GITHUB_NOT_FOUND') throw e;
      githubAssertEpoch(epoch);
      await githubSaveSettings({gistId:'',lastRemoteAt:'',lastRemoteVersion:'',lastHash:'',remoteNewer:false});
    }
  }
  // Like OpenKey: search the authenticated account by the application's file,
  // never by the OAuth client ID, and never select OpenKey's backup file.
  for (let page = 1; page <= 20; page++) {
    const response = await githubFetch(`https://api.github.com/gists?per_page=100&page=${page}`,
      {headers:await githubAuthHeaders()}, epoch);
    if (!response.ok) throw new Error('GITHUB_API_ERROR');
    let items;
    try { items = await response.json(); } catch { throw new Error('GITHUB_INVALID_RESPONSE'); }
    if (!Array.isArray(items)) throw new Error('GITHUB_INVALID_RESPONSE');
    const candidates = items.filter(g => g && g.public === false && g.files?.[GITHUB_SYNC_FILE]
      && Object.keys(g.files).length === 1 && typeof g.id === 'string')
      .sort((a,b) => (Date.parse(b.updated_at)||0) - (Date.parse(a.updated_at)||0));
    for (const candidate of candidates) {
      let gist;
      try { gist = await githubReadGist(candidate.id, epoch); }
      catch(e) { if(e.message === 'GITHUB_NOT_FOUND')continue; throw e; }
      githubValidateGist(gist);
      githubAssertEpoch(epoch);
      await githubSaveSettings({gistId:gist.id,remoteNewer:true,lastHash:'',lastRemoteAt:'',lastRemoteVersion:''});
      return gist;
    }
    const hasNext = /rel="next"/.test(response.headers.get('link') || '');
    if (!hasNext) return null;
  }
  // Never create a duplicate if the search was truncated by the safety limit.
  throw new Error('GITHUB_DISCOVERY_LIMIT');
}
async function githubRemoteCheck(epoch = githubEpoch) {
  const gist = await githubFindRemoteGist(epoch);
  if (!gist) return null;
  const settings = await githubSettings();
  githubValidateGist(gist);
  const revision = gist.history?.[0]?.version || '';
  const remoteNewer = !settings.lastRemoteAt || Date.parse(gist.updated_at)>Date.parse(settings.lastRemoteAt)
    || !!(revision && settings.lastRemoteVersion && revision !== settings.lastRemoteVersion);
  githubAssertEpoch(epoch);
  await githubSaveSettings({remoteNewer});
  return gist;
}
async function githubUpload(explicitPassword) {
  if (githubBusy) throw new Error('GITHUB_BUSY');
  githubBusy=true;
  const epoch=githubEpoch, revision=githubSnapshotRevision;
  try {
    await githubRequireConsent();
    await githubAuthHeaders();
    const password=await githubGetPassword(explicitPassword);
    if(password.length<8)throw new Error('GITHUB_PASSWORD_REQUIRED');
    await githubRemoteCheck(epoch);
    let settings=await githubSettings();
    if(settings.remoteNewer)throw new Error('GITHUB_REMOTE_NEWER');
    const payload=await githubPayload(settings);
    const hash=await githubHash(payload);
    if(hash===settings.lastHash && settings.gistId) {
      await githubSaveSettings({dirty:revision!==githubSnapshotRevision,lastError:''});
      return {skipped:true};
    }
    const envelope=await githubEncrypt(payload,password);
    githubAssertEpoch(epoch);
    const headers=await githubAuthHeaders();
    const body=JSON.stringify({description:'Cookie Manager encrypted backup',public:false,files:{[GITHUB_SYNC_FILE]:{content:JSON.stringify(envelope)}}});
    let gist;
    try { gist=await githubJson('https://api.github.com/gists'+(settings.gistId?'/'+settings.gistId:''),{method:settings.gistId?'PATCH':'POST',headers,body},epoch); }
    catch(e) {
      if(e.message!=='GITHUB_NOT_FOUND'||!settings.gistId)throw e;
      gist=await githubJson('https://api.github.com/gists',{method:'POST',headers,body},epoch);
    }
    githubAssertEpoch(epoch);
    githubValidateGistId(gist.id);
    githubValidateGist(gist);
    const now=new Date().toISOString();
    await githubSaveSettings({gistId:gist.id,lastSyncAt:now,lastRemoteAt:gist.updated_at||now,lastRemoteVersion:gist.history?.[0]?.version||'',lastHash:hash,
      dirty:revision!==githubSnapshotRevision,remoteNewer:false,lastError:''});
    return {uploaded:true};
  } catch(e) {
    if(epoch===githubEpoch)await githubSaveSettings({lastError:githubSafeError(e)});
    throw e;
  } finally { githubBusy=false; if(revision!==githubSnapshotRevision)githubScheduleAuto(); }
}
function githubSnapshotTime(s) { return Math.max(Date.parse(s.savedAt)||0,Date.parse(s.restoredAt)||0); }
async function githubDownload(explicitPassword, restoreBrowserCookies = false) {
  if(githubBusy)throw new Error('GITHUB_BUSY');
  githubBusy=true;
  const epoch=githubEpoch;
  try {
    const password=await githubGetPassword(explicitPassword);
    if(password.length<8)throw new Error('GITHUB_PASSWORD_REQUIRED');
    const gist=await githubFindRemoteGist(epoch);
    if(!gist)throw new Error('GITHUB_NO_GIST');
    githubValidateGist(gist);
    const file=gist.files[GITHUB_SYNC_FILE];
    let content=file.content;
    if(file.truncated===true) {
      if(!file.raw_url || new URL(file.raw_url).hostname!=='gist.githubusercontent.com')throw new Error('GITHUB_UNSAFE_URL');
      const response=await githubFetch(file.raw_url,{headers:await githubAuthHeaders()},epoch);
      if(!response.ok)throw new Error('GITHUB_API_ERROR');
      content=await response.text();
    }
    if(typeof content!=='string'||content.length>70*1024*1024)throw new Error('GITHUB_INVALID_BACKUP');
    let envelope;try{envelope=JSON.parse(content);}catch{throw new Error('GITHUB_INVALID_BACKUP');}
    const remote=await githubDecrypt(envelope,password);
    githubAssertEpoch(epoch);
    const {snapshots}=await chrome.storage.local.get('snapshots');
    const merged=githubCleanSnapshots(snapshots);
    let added=0, kept=0;
    for(const [key,snapshot] of Object.entries(remote.snapshots)) {
      if(!merged[key]||githubSnapshotTime(snapshot)>githubSnapshotTime(merged[key])){merged[key]=snapshot;added++;}else{kept++;}
    }
    githubAssertEpoch(epoch);
    await chrome.storage.local.set({snapshots:{...merged}});
    let restored=0,failed=0;
    if(restoreBrowserCookies && remote.browserCookies?.length) {
      githubAssertEpoch(epoch);
      const result=await new Promise(resolve=>restoreCookies(remote.browserCookies,resolve));
      restored=result.restored||0;failed=result.failed||0;
    }
    githubAssertEpoch(epoch);
    await githubSaveSettings({lastSyncAt:new Date().toISOString(),lastRemoteAt:gist.updated_at,lastRemoteVersion:gist.history?.[0]?.version||'',lastHash:'',remoteNewer:false,dirty:true,lastError:''});
    return {merged:added,kept,restored,failed,browserCookieCount:remote.browserCookies?.length||0};
  } catch(e) {
    if(epoch===githubEpoch)await githubSaveSettings({lastError:githubSafeError(e)});
    throw e;
  } finally {githubBusy=false;}
}
function githubScheduleAuto() {
  if(githubDebounce)clearTimeout(githubDebounce);
  githubDebounce=setTimeout(()=>{
    githubDebounce=null;
    githubMaybeAuto().catch(()=>{});
  },2500);
}
async function githubMaybeAuto() {
  const settings=await githubSettings();
  if(!settings.autoSync||!settings.dirty||settings.remoteNewer||githubBusy)return;
  const state=await githubGetState();
  if(!state.connected||!state.hasPassword)return;
  await githubUpload();
}
async function githubConfigure(settings) {
  if(githubBusy)throw new Error('GITHUB_BUSY');
  const epoch=githubEpoch;
  if(!settings || typeof settings!=='object')throw new Error('GITHUB_INVALID_SETTINGS');
  const changes={};
  if(typeof settings.autoSync==='boolean')changes.autoSync=settings.autoSync;
  if(typeof settings.includeAllBrowserCookies==='boolean') {
    changes.includeAllBrowserCookies=settings.includeAllBrowserCookies;
    changes.dirty=true;
  }
  if(settings.gistId!==undefined) {
    changes.gistId=settings.gistId?githubValidateGistId(settings.gistId):'';
    changes.lastHash='';changes.lastRemoteAt='';changes.lastRemoteVersion='';changes.remoteNewer=!!changes.gistId;
  }
  if(changes.autoSync) {
    await githubRequireConsent();
    const state=await githubGetState();
    if(!state.connected)throw new Error('GITHUB_NOT_CONNECTED');
    if(!state.hasPassword)throw new Error('GITHUB_PASSWORD_REQUIRED');
    changes.dirty=true;
  }
  githubAssertEpoch(epoch);
  await githubSaveSettings(changes);
  if(changes.autoSync)githubScheduleAuto();
}
async function encryptBackupWithSavedPassword(payload) {
  const password = await githubGetPassword();
  if (!password || password.length < 8) throw new Error('GITHUB_PASSWORD_REQUIRED');
  if (!payload || typeof payload !== 'object') throw new Error('GITHUB_INVALID_BACKUP');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await githubDerive(password, salt, ['encrypt']);
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return {
    success: true,
    envelope: {
      magic: 'CMBAK1',
      version: 3,
      kdf: 'PBKDF2-SHA256',
      iterations: 310000,
      cipher: 'AES-256-GCM',
      salt: githubBase64(salt),
      iv: githubBase64(iv),
      encrypted: true,
      exportedAt: payload.exportedAt,
      data: githubBase64(new Uint8Array(ciphertext))
    }
  };
}

async function githubDispatch(req) {
  let result={};
  switch(req.action) {
    case 'githubGetState':break;
    case 'githubGetPassword':
      return {success:true,password:await githubGetPassword()};
    case 'githubStartLogin':await githubStartLogin();break;
    case 'githubPollLogin':await githubPollLogin();break;
    case 'githubLogout':await githubClearConnection();break;
    case 'githubDisconnect':await githubClearConnection(false,true);break;
    case 'githubClearPassword': {
      if (githubDebounce) clearTimeout(githubDebounce);
      githubDebounce = null;
      githubPassword = '';
      await githubSessionRemove('githubSyncPassword');
      await githubSaveSettings({ autoSync: false });
      break;
    }
    case 'githubSetPassword': {
      const epoch=githubEpoch;
      if(typeof req.password!=='string'||req.password.length<8)throw new Error('GITHUB_PASSWORD_REQUIRED');
      if(req.remember && !chrome.storage.session)throw new Error('GITHUB_SESSION_UNAVAILABLE');
      githubPassword=req.password;
      if(req.remember)await chrome.storage.session.set({githubSyncPassword:req.password});
      else await githubSessionRemove('githubSyncPassword');
      if(epoch!==githubEpoch){githubPassword='';await githubSessionRemove('githubSyncPassword');throw new Error('GITHUB_CANCELLED');}
      githubScheduleAuto();break;
    }
    case 'githubConfigure':await githubConfigure(req.settings);break;
    case 'githubUpload':result=await githubUpload(req.password);break;
    case 'githubDownload':result=await githubDownload(req.password,req.restoreBrowserCookies===true);break;
    case 'githubCheckRemote': {
      const state=await githubGetState();
      if(state.connected&&state.autoSync) {
        await githubRemoteCheck();
        const settings=await githubSettings();
        if(settings.dirty&&!settings.remoteNewer)githubScheduleAuto();
      }
      break;
    }
    default:throw new Error('GITHUB_UNKNOWN_ACTION');
  }
  if(['githubStartLogin','githubSetPassword','githubClearPassword','githubConfigure'].includes(req.action)) {
    await githubSaveSettings({lastError:''});
  }
  return {success:true,...result,state:await githubGetState(req.clearOkBadge === true)};
}
if(chrome.storage?.onChanged?.addListener) {
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area!=='local'||!changes.snapshots)return;
    ++githubSnapshotRevision;
    githubSaveSettings({dirty:true,localChangedAt:new Date().toISOString()}).then(githubScheduleAuto).catch(()=>{});
  });
}
if(chrome.permissions?.onRemoved?.addListener) {
  chrome.permissions.onRemoved.addListener(removed=>{
    if(removed.data_collection?.length)githubClearConnection().catch(()=>{});
  });
}
githubResumePendingLogin().catch(()=>{});
