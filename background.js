'use strict';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (sender && sender.id && sender.id !== chrome.runtime.id) return false;
  if (!req || typeof req.action !== 'string') return false;

  switch (req.action) {
    case 'getActiveTab':
      getActiveTab(sendResponse);
      return true;
    case 'getAllCookies':
      getAllBackupCookies(sendResponse);
      return true;
    case 'getCookiesForUrl':
      getCookiesForUrl(req.url, sendResponse);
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
  return `${c.name}|${c.domain}|${c.path || '/'}|${c.storeId || ''}|${pk}`;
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
    const all = await chrome.cookies.getAll({});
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

async function getCookiesForUrl(url, cb) {
  try {
    if (!isValidHttpUrl(url)) {
      cb({ success: false, error: 'Only HTTP/HTTPS URLs are supported' });
      return;
    }
    const cookies = await chrome.cookies.getAll({ url });
    const seen = new Set();
    const unique = cookies.filter(c => {
      const k = cookieIdentityKey(c);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    cb({ success: true, cookies: unique });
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
