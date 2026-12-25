#!/usr/bin/env python3
"""Render crisp icons, real popup captures (with mock data), store screenshots, and promo tiles."""
from __future__ import annotations

import base64
import json
import shutil
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ICONS_DIR = ROOT / "icons"
STORE_DIR = ROOT / "store-assets"
SHOTS_DIR = STORE_DIR / "screenshots"
RAW_DIR = STORE_DIR / "_raw"

ICON_SVG = """<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>
  html, body {{ margin: 0; padding: 0; background: transparent; width: 512px; height: 512px; overflow: hidden; }}
  svg {{ display: block; width: 512px; height: 512px; }}
</style></head>
<body>
<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fb7c2b"/>
      <stop offset="100%" stop-color="#d94613"/>
    </linearGradient>
    <filter id="sh" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#7c2d12" flood-opacity="0.28"/>
    </filter>
  </defs>
  <rect x="{pad}" y="{pad}" width="{size}" height="{size}" rx="{rx}" fill="url(#bg)" filter="url(#sh)"/>
  <g transform="translate(256,256) scale({scale}) translate(-256,-256)">
    <!-- Cookie -->
    <path d="M236 116 C161 116 100 177 100 252 C100 327 161 388 236 388 C258 388 279 383 298 373 C272 345 266 303 284 268 C299 240 328 223 360 222 C355 210 347 199 338 190 C313 191 291 174 287 150 C285 139 286 128 291 119 C274 117 255 116 236 116 Z" fill="#ffffff"/>
    <circle cx="178" cy="204" r="21" fill="#df5320"/>
    <circle cx="242" cy="252" r="16" fill="#df5320"/>
    <circle cx="182" cy="306" r="22" fill="#df5320"/>
    <!-- Shield/Gear badge -->
    <g transform="translate(330,320)">
      <circle cx="0" cy="0" r="82" fill="#df5320"/>
      <path d="M0 -64 L13 -64 L17 -48 C23 -46 28 -44 33 -40 L47 -49 L56 -40 L47 -26 C51 -21 53 -16 55 -10 L71 -6 L71 7 L55 11 C53 17 51 22 47 27 L56 41 L47 50 L33 41 C28 45 23 47 17 49 L13 65 L0 65 L-4 49 C-10 47 -15 45 -20 41 L-34 50 L-43 41 L-34 27 C-38 22 -40 17 -42 11 L-58 7 L-58 -6 L-42 -10 C-40 -16 -38 -21 -34 -26 L-43 -40 L-34 -49 L-20 -40 C-15 -44 -10 -46 -4 -48 Z" fill="#ffffff" transform="translate(-5.5,0) scale(0.95)"/>
      <circle cx="0" cy="0" r="24" fill="#df5320"/>
    </g>
  </g>
</svg>
</body>
</html>"""

MOCK_CHROME_JS = """
(() => {
  const MOCK_LANG = window.__MOCK_LANG || 'en';
  const now = Date.now() / 1000;
  const mockTab = {
    success: true,
    tabId: 101,
    url: 'https://github.com/lowji194/Extension-Cookie-Manager',
    origin: 'https://github.com',
    hostname: 'github.com',
    title: 'GitHub',
    isSupportedSite: true
  };
  const mockLiveCookies = [
    {
      name: 'user_session',
      value: 'b84f92a7c1e04d3fa6c9821e4d55b02c79a1e3f8d6c4b2a0918273645546372819a0b1c2d3e4f5',
      domain: 'github.com', path: '/', secure: true, httpOnly: true, session: false, sameSite: 'lax', expirationDate: now + 86400 * 14
    },
    {
      name: '__Host-user_session_same_site',
      value: 'b84f92a7c1e04d3fa6c9821e4d55b02c79a1e3f8d6c4b2a09182736455463728',
      domain: 'github.com', path: '/', secure: true, httpOnly: true, hostOnly: true, session: false, sameSite: 'strict', expirationDate: now + 86400 * 14
    },
    {
      name: 'logged_in',
      value: 'yes',
      domain: '.github.com', path: '/', secure: true, httpOnly: true, session: false, sameSite: 'lax', expirationDate: now + 86400 * 365
    },
    {
      name: 'dotcom_user',
      value: 'alex-dev',
      domain: '.github.com', path: '/', secure: true, httpOnly: false, session: false, sameSite: 'lax', expirationDate: now + 86400 * 365
    },
    {
      name: '_gh_sess',
      value: 'eyJfcmFpbHMiOnsibWVzc2FnZSI6IklqbG1ZalJtWXpSa01qWmtNVEJpT1dRNU9HUTJNR1pqT1RSaSJ9fQ==--8f3a1c2d',
      domain: 'github.com', path: '/', secure: true, httpOnly: true, session: true, sameSite: 'lax'
    },
    {
      name: 'preferred_color_mode',
      value: 'light',
      domain: '.github.com', path: '/', secure: true, httpOnly: false, session: false, sameSite: 'lax', partitionKey: { topLevelSite: 'https://github.com' }, expirationDate: now + 86400 * 30
    }
  ];
  const mockSnapshots = {
    'https://github.com::Work Account': {
      key: 'https://github.com::Work Account',
      label: 'Work Account',
      origin: 'https://github.com',
      cookies: mockLiveCookies,
      savedAt: '2026-12-24T09:15:00.000Z',
      count: 6
    },
    'https://github.com::Personal Profile': {
      key: 'https://github.com::Personal Profile',
      label: 'Personal Profile',
      origin: 'https://github.com',
      cookies: mockLiveCookies.slice(0, 5),
      savedAt: '2026-12-22T18:40:00.000Z',
      count: 5
    },
    'https://figma.com::Design Team': {
      key: 'https://figma.com::Design Team',
      label: 'Design Team',
      origin: 'https://figma.com',
      cookies: Array.from({ length: 8 }, (_, i) => ({ name: 'fg_' + i, value: 'v' + i, domain: '.figma.com', path: '/', secure: true })),
      savedAt: '2026-12-20T14:22:00.000Z',
      count: 8,
      imported: true
    },
    'https://linear.app::Engineering': {
      key: 'https://linear.app::Engineering',
      label: 'Engineering',
      origin: 'https://linear.app',
      cookies: Array.from({ length: 4 }, (_, i) => ({ name: 'ln_' + i, value: 'v' + i, domain: '.linear.app', path: '/', secure: true })),
      savedAt: '2026-12-18T10:05:00.000Z',
      count: 4
    }
  };
  const mockStore = {
    snapshots: mockSnapshots,
    activeCookieSessions: { 'github.com': 'Work Account' },
    onlyCurrentSite: false,
    uiLang: MOCK_LANG
  };
  const fakeAllCookies = [];
  for (let i = 0; i < 184; i++) {
    fakeAllCookies.push({ name: 'c' + i, value: 'val', domain: '.site' + (i % 27) + '.example', path: '/', secure: true });
  }
  window.chrome = {
    i18n: {
      getUILanguage: () => MOCK_LANG === 'vi' ? 'vi-VN' : 'en-US'
    },
    runtime: {
      id: 'mock-ext-id',
      lastError: null,
      sendMessage: (payload, cb) => {
        setTimeout(() => {
          if (payload.action === 'getActiveTab') return cb(mockTab);
          if (payload.action === 'getSavedAll') return cb({ success: true, snapshots: mockStore.snapshots });
          if (payload.action === 'getCookiesForUrl') return cb({ success: true, cookies: mockLiveCookies });
          if (payload.action === 'getAllCookies') return cb({ success: true, cookies: fakeAllCookies });
          cb({ success: true });
        }, 10);
      }
    },
    tabs: {
      reload: (_id, _opts, cb) => cb && cb()
    },
    storage: {
      local: {
        QUOTA_BYTES: 10485760,
        getBytesInUse: async () => 184320,
        get: async (keys) => {
          if (keys === null || keys === undefined) return { ...mockStore };
          if (typeof keys === 'string') return { [keys]: mockStore[keys] };
          const out = {};
          for (const k of keys) out[k] = mockStore[k];
          return out;
        },
        set: async (obj) => { Object.assign(mockStore, obj); },
        remove: async (keys) => { for (const k of (Array.isArray(keys) ? keys : [keys])) delete mockStore[k]; }
      }
    }
  };
})();
"""


def img_data_uri(path: Path) -> str:
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:image/png;base64,{b64}"


def save_rgb_png(src_path: Path, dst_path: Path, size: tuple[int, int] | None = None) -> None:
    with Image.open(src_path) as im:
        rgb = im.convert("RGB")
        if size and rgb.size != size:
            rgb = rgb.resize(size, Image.Resampling.LANCZOS)
        rgb.save(dst_path, format="PNG", optimize=True)


CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"


def launch_browser(pw):
    if Path(CHROME_PATH).is_file():
        return pw.chromium.launch(executable_path=CHROME_PATH, headless=True)
    return pw.chromium.launch(headless=True)


def render_icons(pw) -> None:
    browser = launch_browser(pw)
    page = browser.new_page(viewport={"width": 512, "height": 512}, device_scale_factor=1)

    # Full-bleed squircle for small toolbar icons & Edge 300x300
    full_path = RAW_DIR / "icon-full-512.png"
    page.set_content(ICON_SVG.format(pad=24, size=464, rx=108, scale=1.08))
    page.screenshot(path=str(full_path), omit_background=True)

    # CWS/AMO 128px spec: 96x96 artwork + 16px transparent margin (scaled 4x = 384 artwork, 64 margin)
    padded_path = RAW_DIR / "icon-cws-512.png"
    page.set_content(ICON_SVG.format(pad=64, size=384, rx=90, scale=0.88))
    page.screenshot(path=str(padded_path), omit_background=True)

    browser.close()

    with Image.open(full_path) as im:
        for sz in (16, 32, 48, 64):
            im.resize((sz, sz), Image.Resampling.LANCZOS).save(ICONS_DIR / f"logo-{sz}.png", format="PNG", optimize=True)
        im.resize((300, 300), Image.Resampling.LANCZOS).save(STORE_DIR / "edge-logo-300x300.png", format="PNG", optimize=True)

    with Image.open(padded_path) as im:
        im.resize((128, 128), Image.Resampling.LANCZOS).save(ICONS_DIR / "logo-128.png", format="PNG", optimize=True)


def capture_popup_states(pw) -> dict[str, Path]:
    popup_url = (ROOT / "popup.html").as_uri()
    captures: dict[str, Path] = {}
    browser = launch_browser(pw)

    def snap(key: str, lang: str, setup_js: str = "") -> None:
        ctx = browser.new_context(viewport={"width": 430, "height": 580}, device_scale_factor=2)
        page = ctx.new_page()
        page.add_init_script(f"window.__MOCK_LANG = {json.dumps(lang)};")
        page.add_init_script(MOCK_CHROME_JS)
        page.goto(popup_url, wait_until="networkidle")
        page.wait_for_timeout(250)
        if setup_js:
            page.evaluate(setup_js)
            page.wait_for_timeout(250)
        out = RAW_DIR / f"popup-{key}.png"
        page.screenshot(path=str(out))
        captures[key] = out
        ctx.close()

    snap("saved_en", "en")
    snap("live_en", "en", "document.querySelector('.tab[data-tab=\"live\"]').click();")
    snap("backup_en", "en", "document.querySelector('.tab[data-tab=\"backup\"]').click(); setTimeout(()=>{ const pw=document.getElementById('bak-export-password'); if(pw) pw.value='••••••••••••'; const nm=document.getElementById('bak-backup-name'); if(nm) nm.value='workstation-backup-2026'; }, 50);")
    snap("saved_vi", "vi")
    snap("decrypt_en", "en", """
      document.querySelector('.tab[data-tab="backup"]').click();
      setTimeout(() => {
        openAppDialog({
          tone: 'warn',
          icon: ICONS.lock,
          title: t('decryptTitle'),
          subtitle: t('decryptSub'),
          showCancel: true,
          confirmText: t('decryptBtn'),
          cancelText: t('cancelBtn'),
          input: { label: t('decryptLabel'), type: 'password', value: '••••••••••••', placeholder: t('decryptPlaceholder') }
        });
        setTimeout(() => {
          const inp = document.getElementById('dlg-input');
          if (inp) { inp.blur(); inp.setSelectionRange(0, 0); }
        }, 60);
      }, 80);
    """)

    browser.close()
    return captures


def slide_html(badge: str, title: str, subtitle: str, bullets: list[str], shot_uri: str, icon_uri: str, extra_shot_uri: str | None = None, lang_tag: str = "") -> str:
    bullet_html = "".join(f'<li><span class="check">✓</span><span>{b}</span></li>' for b in bullets)
    if (extra_shot_uri):
        visual_html = f"""
          <div class="dual-wrap">
            <div class="phone-wrap left">
              <div class="lang-chip">English</div>
              <div class="phone-card"><img src="{shot_uri}" alt="EN UI" /></div>
            </div>
            <div class="phone-wrap right">
              <div class="lang-chip vi">Tiếng Việt</div>
              <div class="phone-card"><img src="{extra_shot_uri}" alt="VI UI" /></div>
            </div>
          </div>
        """
    else:
        tag_html = f'<div class="floating-chip">{lang_tag}</div>' if lang_tag else ''
        visual_html = f"""
          <div class="single-wrap">
            {tag_html}
            <div class="phone-card single">
              <img src="{shot_uri}" alt="Extension UI" />
            </div>
          </div>
        """
    return f"""<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{
    width: 1280px; height: 800px; overflow: hidden;
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    background:
      radial-gradient(circle at 82% 18%, rgba(251, 146, 60, 0.18), transparent 42%),
      radial-gradient(circle at 12% 88%, rgba(249, 115, 22, 0.12), transparent 38%),
      linear-gradient(135deg, #fffaf5 0%, #f8fafc 55%, #f1f5f9 100%);
    color: #0f172a;
    display: flex;
    align-items: center;
    padding: 56px 64px;
    gap: 44px;
  }}
  .brand-row {{ display: flex; align-items: center; gap: 12px; margin-bottom: 24px; }}
  .brand-row img {{ width: 42px; height: 42px; border-radius: 10px; }}
  .brand-name {{ font-size: 18px; font-weight: 700; color: #334155; letter-spacing: -0.01em; }}
  .copy {{ width: 540px; flex-shrink: 0; }}
  .badge {{
    display: inline-flex; align-items: center; gap: 8px;
    background: #fff7ed; color: #c2410c; border: 1px solid #fed7aa;
    border-radius: 999px; padding: 7px 14px; font-size: 13px; font-weight: 700;
    letter-spacing: 0.03em; text-transform: uppercase; margin-bottom: 20px;
  }}
  h1 {{ font-size: 50px; line-height: 1.08; font-weight: 800; letter-spacing: -0.03em; margin-bottom: 18px; color: #0f172a; }}
  h1 em {{ font-style: normal; color: #df5320; }}
  .sub {{ font-size: 20px; line-height: 1.5; color: #475569; margin-bottom: 28px; }}
  ul {{ list-style: none; display: flex; flex-direction: column; gap: 14px; margin-bottom: 30px; }}
  li {{ display: flex; align-items: center; gap: 12px; font-size: 17px; font-weight: 600; color: #1e293b; }}
  .check {{
    width: 26px; height: 26px; border-radius: 999px; background: #f0fdf4;
    border: 1px solid #bbf7d0; color: #15803d; display: inline-flex;
    align-items: center; justify-content: center; font-weight: 800; font-size: 14px; flex-shrink: 0;
  }}
  .trust-row {{ display: flex; gap: 10px; flex-wrap: wrap; }}
  .pill {{
    background: #ffffff; border: 1px solid #e2e8f0; border-radius: 999px;
    padding: 7px 13px; font-size: 13px; font-weight: 700; color: #475569;
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
  }}
  .stage {{ flex: 1; display: flex; align-items: center; justify-content: center; height: 100%; position: relative; }}
  .single-wrap {{ position: relative; }}
  .phone-card {{
    background: #ffffff; border-radius: 22px; overflow: hidden;
    border: 1px solid #e2e8f0;
    box-shadow: 0 28px 65px rgba(15, 23, 42, 0.16), 0 8px 20px rgba(15, 23, 42, 0.06);
  }}
  .phone-card.single img {{ width: 452px; height: auto; display: block; }}
  .dual-wrap {{ position: relative; width: 596px; height: 620px; }}
  .dual-wrap .phone-wrap {{ position: absolute; width: 356px; }}
  .dual-wrap .phone-card {{ width: 100%; border-radius: 18px; }}
  .dual-wrap .phone-card img {{ width: 100%; display: block; }}
  .dual-wrap .phone-wrap.left {{ left: 0; top: 28px; transform: rotate(-2.5deg); z-index: 1; }}
  .dual-wrap .phone-wrap.right {{ right: 0; bottom: 8px; transform: rotate(2.5deg); z-index: 2; }}
  .lang-chip {{
    position: absolute; top: -15px; left: 18px; z-index: 3;
    background: #0f172a; color: #fff; font-size: 11px; font-weight: 800;
    padding: 5px 12px; border-radius: 999px; letter-spacing: 0.02em;
    box-shadow: 0 6px 16px rgba(15,23,42,0.22);
  }}
  .lang-chip.vi {{ background: #df5320; left: auto; right: 18px; }}
  .floating-chip {{
    position: absolute; top: -22px; right: 20px; z-index: 3;
    background: #0f172a; color: #ffffff; border-radius: 999px;
    padding: 8px 16px; font-size: 12px; font-weight: 700;
    box-shadow: 0 10px 26px rgba(15, 23, 42, 0.22);
  }}
</style></head>
<body>
  <div class="copy">
    <div class="brand-row">
      <img src="{icon_uri}" alt="Logo" />
      <span class="brand-name">Cookie Manager · v7.6</span>
    </div>
    <div class="badge">{badge}</div>
    <h1>{title}</h1>
    <p class="sub">{subtitle}</p>
    <ul>{bullet_html}</ul>
    <div class="trust-row">
      <span class="pill">🔒 100% Offline</span>
      <span class="pill">🛡 AES-256-GCM</span>
      <span class="pill">⚡ Zero Cloud</span>
    </div>
  </div>
  <div class="stage">{visual_html}</div>
</body>
</html>"""


def promo_small_html(icon_uri: str) -> str:
    return f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{
    width: 440px; height: 280px; overflow: hidden;
    font-family: 'Segoe UI', system-ui, sans-serif;
    background: linear-gradient(135deg, #fff7ed 0%, #ffffff 55%, #f1f5f9 100%);
    color: #0f172a; display: flex; flex-direction: column;
    justify-content: center; padding: 30px 32px; position: relative;
  }}
  .orb {{
    position: absolute; right: -45px; bottom: -50px; width: 200px; height: 200px;
    border-radius: 50%; background: radial-gradient(circle, rgba(223,83,32,0.22), transparent 70%);
  }}
  .top {{ display: flex; align-items: center; gap: 14px; margin-bottom: 16px; position: relative; }}
  .top img {{ width: 58px; height: 58px; }}
  .kicker {{ font-size: 11px; font-weight: 800; color: #c2410c; letter-spacing: 0.08em; text-transform: uppercase; }}
  h1 {{ font-size: 27px; font-weight: 800; line-height: 1.1; letter-spacing: -0.02em; }}
  p {{ font-size: 14px; color: #475569; line-height: 1.45; margin-bottom: 18px; max-width: 340px; position: relative; }}
  .chips {{ display: flex; gap: 7px; flex-wrap: wrap; position: relative; }}
  .chip {{
    font-size: 11px; font-weight: 700; padding: 5px 10px; border-radius: 999px;
    background: #ffffff; border: 1px solid #e2e8f0; color: #334155;
  }}
  .chip.acc {{ background: #df5320; border-color: #df5320; color: #fff; }}
</style></head>
<body>
  <div class="orb"></div>
  <div class="top">
    <img src="{icon_uri}" alt="Logo" />
    <div>
      <div class="kicker">100% Local &amp; Private</div>
      <h1>Cookie Manager</h1>
    </div>
  </div>
  <p>Save, switch, inspect, and back up site cookies with AES-256-GCM encryption. Zero cloud.</p>
  <div class="chips">
    <span class="chip acc">AES-256-GCM</span>
    <span class="chip">Snapshots</span>
    <span class="chip">EN / VI</span>
  </div>
</body></html>"""


def promo_marquee_html(icon_uri: str, saved_uri: str, live_uri: str) -> str:
    return f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{
    width: 1400px; height: 560px; overflow: hidden;
    font-family: 'Segoe UI', system-ui, sans-serif;
    background:
      radial-gradient(circle at 75% 20%, rgba(251,146,60,0.22), transparent 40%),
      linear-gradient(125deg, #0f172a 0%, #1e293b 52%, #2b1d18 100%);
    color: #ffffff; display: flex; align-items: center; padding: 48px 72px; gap: 48px;
  }}
  .left {{ width: 590px; flex-shrink: 0; }}
  .brand {{ display: flex; align-items: center; gap: 14px; margin-bottom: 20px; }}
  .brand img {{ width: 56px; height: 56px; }}
  .tag {{
    display: inline-block; font-size: 12px; font-weight: 800; letter-spacing: 0.08em;
    text-transform: uppercase; color: #fdba74; background: rgba(251,146,60,0.16);
    border: 1px solid rgba(251,146,60,0.35); padding: 5px 12px; border-radius: 999px;
  }}
  h1 {{ font-size: 52px; font-weight: 800; line-height: 1.07; letter-spacing: -0.03em; margin-bottom: 16px; }}
  h1 em {{ font-style: normal; color: #fb923c; }}
  p {{ font-size: 19px; color: #cbd5e1; line-height: 1.5; margin-bottom: 26px; max-width: 530px; }}
  .badges {{ display: flex; gap: 10px; flex-wrap: wrap; }}
  .b {{
    font-size: 13px; font-weight: 700; padding: 8px 14px; border-radius: 999px;
    background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.16); color: #f8fafc;
  }}
  .right {{ flex: 1; position: relative; height: 470px; }}
  .card {{
    position: absolute; width: 328px; border-radius: 18px; overflow: hidden;
    border: 1px solid rgba(255,255,255,0.18);
    box-shadow: 0 28px 60px rgba(0,0,0,0.45);
  }}
  .card img {{ width: 100%; display: block; }}
  .c1 {{ left: 20px; top: 8px; transform: rotate(-3deg); z-index: 2; }}
  .c2 {{ right: 10px; top: 34px; transform: rotate(3deg); z-index: 1; }}
</style></head>
<body>
  <div class="left">
    <div class="brand">
      <img src="{icon_uri}" alt="Logo" />
      <span class="tag">Manifest V3 · Chrome · Edge · Firefox</span>
    </div>
    <h1>Manage Cookies<br/><em>100% Locally.</em></h1>
    <p>Save session snapshots, inspect live cookies, and export AES-256-GCM encrypted backups—with zero servers or tracking.</p>
    <div class="badges">
      <span class="b">🔒 Web Crypto AES-256-GCM</span>
      <span class="b">⚡ 1-Click Switch</span>
      <span class="b">🌏 EN / VI Bilingual</span>
    </div>
  </div>
  <div class="right">
    <div class="card c1"><img src="{saved_uri}" alt="Saved Snapshots" /></div>
    <div class="card c2"><img src="{live_uri}" alt="Live Cookies" /></div>
  </div>
</body></html>"""


def slide_offline_html(icon_uri: str, decrypt_uri: str) -> str:
    return f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{
    width: 1280px; height: 800px; overflow: hidden;
    font-family: 'Segoe UI', system-ui, sans-serif;
    background:
      radial-gradient(circle at 85% 80%, rgba(251,146,60,0.18), transparent 42%),
      linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
    color: #f8fafc; display: flex; align-items: center; padding: 56px 64px; gap: 48px;
  }}
  .copy {{ width: 560px; flex-shrink: 0; }}
  .brand {{ display: flex; align-items: center; gap: 12px; margin-bottom: 24px; }}
  .brand img {{ width: 42px; height: 42px; }}
  .brand span {{ font-size: 18px; font-weight: 700; color: #e2e8f0; }}
  .badge {{
    display: inline-block; background: rgba(251,146,60,0.16); color: #fdba74;
    border: 1px solid rgba(251,146,60,0.38); border-radius: 999px;
    padding: 7px 14px; font-size: 13px; font-weight: 700; text-transform: uppercase;
    letter-spacing: 0.04em; margin-bottom: 20px;
  }}
  h1 {{ font-size: 48px; line-height: 1.09; font-weight: 800; letter-spacing: -0.03em; margin-bottom: 18px; }}
  h1 em {{ font-style: normal; color: #fb923c; }}
  .sub {{ font-size: 19px; line-height: 1.5; color: #cbd5e1; margin-bottom: 28px; }}
  .grid {{ display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 26px; }}
  .tile {{
    background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12);
    border-radius: 14px; padding: 16px;
  }}
  .tile strong {{ display: block; font-size: 16px; color: #fff; margin-bottom: 4px; }}
  .tile span {{ font-size: 13px; color: #cbd5e1; line-height: 1.4; }}
  .browsers {{ display: flex; gap: 10px; }}
  .bp {{
    background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2);
    border-radius: 999px; padding: 7px 14px; font-size: 13px; font-weight: 700;
  }}
  .stage {{ flex: 1; display: flex; align-items: center; justify-content: center; }}
  .card {{
    border-radius: 22px; overflow: hidden; border: 1px solid rgba(255,255,255,0.18);
    box-shadow: 0 30px 70px rgba(0,0,0,0.45);
  }}
  .card img {{ width: 452px; display: block; }}
</style></head>
<body>
  <div class="copy">
    <div class="brand">
      <img src="{icon_uri}" alt="Logo" />
      <span>Cookie Manager · v7.6</span>
    </div>
    <div class="badge">Privacy First · Zero Cloud</div>
    <h1>Your Cookies <em>Never</em> Leave Your Device</h1>
    <p class="sub">Built on native browser Web Crypto API with zero external libraries, zero tracking, and verified local-only operation.</p>
    <div class="grid">
      <div class="tile"><strong>AES-256-GCM</strong><span>Authenticated encryption prevents tampering</span></div>
      <div class="tile"><strong>PBKDF2 310,000</strong><span>SHA-256 key derivation resists brute-force</span></div>
      <div class="tile"><strong>Zero Dependencies</strong><span>No third-party JS or remote code</span></div>
      <div class="tile"><strong>Manifest V3</strong><span>Clean architecture across major browsers</span></div>
    </div>
    <div class="browsers">
      <span class="bp">Google Chrome</span>
      <span class="bp">Microsoft Edge</span>
      <span class="bp">Mozilla Firefox</span>
    </div>
  </div>
  <div class="stage">
    <div class="card"><img src="{decrypt_uri}" alt="Decrypt Backup Dialog" /></div>
  </div>
</body></html>"""


def main() -> None:
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    SHOTS_DIR.mkdir(parents=True, exist_ok=True)
    RAW_DIR.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as pw:
        print("1. Rendering icons...")
        render_icons(pw)

        print("2. Capturing real extension UI states...")
        caps = capture_popup_states(pw)

        icon_uri = img_data_uri(ICONS_DIR / "logo-128.png")
        saved_en = img_data_uri(caps["saved_en"])
        live_en = img_data_uri(caps["live_en"])
        backup_en = img_data_uri(caps["backup_en"])
        saved_vi = img_data_uri(caps["saved_vi"])
        decrypt_en = img_data_uri(caps["decrypt_en"])

        browser = launch_browser(pw)

        slides = [
            ("screenshot-1-saved-1280x800.png", slide_html(
                "Session Snapshots",
                "Switch Site Sessions in <em>One Click</em>",
                "Save named cookie profiles grouped by domain and restore accounts anytime.",
                ["Filter snapshots by active website", "One-click Restore, Copy header & Export JSON", "Drag & drop .json cookie files to import"],
                saved_en, icon_uri, lang_tag="Saved Tab"
            )),
            ("screenshot-2-live-1280x800.png", slide_html(
                "Live Inspector",
                "Inspect & Copy Cookies <em>Instantly</em>",
                "Search, inspect flags, copy headers for curl/Postman, or sign out cleanly.",
                ["Instant search by name, value, or domain", "Clear Secure, HttpOnly, Session & Partitioned flags", "Delete exact cookies or one-click site sign out"],
                live_en, icon_uri, lang_tag="Current Tab"
            )),
            ("screenshot-3-backup-1280x800.png", slide_html(
                "Local Encrypted Backup",
                "Back Up All Cookies with <em>AES-256-GCM</em>",
                "Export your entire cookie store and snapshots into a single encrypted .bak file.",
                ["Native Web Crypto API (PBKDF2-SHA256, 310k rounds)", "Built-in local storage usage monitor", "Fast drag-and-drop restore with summary confirmation"],
                backup_en, icon_uri, lang_tag="Backup Tab"
            )),
            ("screenshot-4-bilingual-1280x800.png", slide_html(
                "Bilingual Interface",
                "Seamless <em>English</em> &amp; <em>Tiếng Việt</em> UI",
                "Automatically matches your browser language on first open with instant switching.",
                ["Auto-detects browser UI language via chrome.i18n", "Instant EN / VI switch in the popup header", "Consistent light UI built for daily workflows"],
                saved_en, icon_uri, extra_shot_uri=saved_vi
            )),
            ("screenshot-5-offline-1280x800.png", slide_offline_html(icon_uri, decrypt_en)),
        ]

        print("3. Rendering 1280x800 RGB screenshots...")
        page = browser.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
        for fname, html in slides:
            raw_out = RAW_DIR / fname
            page.set_content(html, wait_until="load")
            page.screenshot(path=str(raw_out))
            save_rgb_png(raw_out, SHOTS_DIR / fname, (1280, 800))

        # Update root README screenshot
        shutil.copy2(SHOTS_DIR / "screenshot-1-saved-1280x800.png", ROOT / "screenshot-1280x800.png")

        print("4. Rendering promo tiles...")
        p_small = browser.new_page(viewport={"width": 440, "height": 280}, device_scale_factor=1)
        p_small.set_content(promo_small_html(icon_uri), wait_until="load")
        raw_small = RAW_DIR / "promo-small-440x280.png"
        p_small.screenshot(path=str(raw_small))
        save_rgb_png(raw_small, STORE_DIR / "promo-small-440x280.png", (440, 280))

        p_marq = browser.new_page(viewport={"width": 1400, "height": 560}, device_scale_factor=1)
        p_marq.set_content(promo_marquee_html(icon_uri, saved_en, live_en), wait_until="load")
        raw_marq = RAW_DIR / "promo-marquee-1400x560.png"
        p_marq.screenshot(path=str(raw_marq))
        save_rgb_png(raw_marq, STORE_DIR / "promo-marquee-1400x560.png", (1400, 560))

        browser.close()

    # Clean intermediate raw files
    shutil.rmtree(RAW_DIR, ignore_errors=True)
    print("Done! Assets written to store-assets/ and icons/.")


if __name__ == "__main__":
    main()
