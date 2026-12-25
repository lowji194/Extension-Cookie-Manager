# Store Listing & Submission Kit (Chrome / Edge / Firefox)

Use this document directly when filling out the developer dashboards on:
- **Chrome Web Store:** https://chrome.google.com/webstore/devconsole
- **Microsoft Edge Add-ons (Partner Center):** https://partner.microsoft.com/en-us/dashboard/microsoftedge/overview
- **Firefox Add-ons (AMO):** https://addons.mozilla.org/developers/

---

## 1. Core Metadata

- **Extension Name (EN):** `Cookie Manager - Local Session & Backup` (39 chars)
- **Extension Name (VI):** `Cookie Manager - Quản Lý & Sao Lưu Cục Bộ` (41 chars)
- **Version:** `7.6.0`
- **Category:** Developer Tools (or Productivity / Privacy & Security on Firefox)
- **Short Description (EN, 118 chars):**
  `Save, switch, inspect, import/export, and back up site cookies locally with AES-256-GCM encryption. 100% offline, no cloud.`
- **Short Description (VI, 113 chars):**
  `Lưu, xem, chuyển đổi, nhập/xuất và sao lưu cookie cục bộ theo từng trang với mã hoá AES-256-GCM. 100% ngoại tuyến.`
- **Homepage URL:** `https://github.com/lowji194/Extension-Cookie-Manager`
- **Support URL:** `https://github.com/lowji194/Extension-Cookie-Manager/issues`
- **Privacy Policy URL (publish `PRIVACY.md` publicly via GitHub / GitHub Pages):**
  `https://github.com/lowji194/Extension-Cookie-Manager/blob/main/PRIVACY.md`
  *(Recommend verifying the exact default branch name before submitting!)*

---

## 2. Single Purpose Description (Chrome Web Store / Edge)

> Manage, switch, inspect, and locally back up browser cookies and sessions with optional on-device AES-256-GCM encryption, without transmitting any data off the user's device.

---

## 3. Permission Justifications

- **`cookies`:** Required to read, save, restore, copy, and delete website cookies directly upon user action inside the extension popup.
- **`storage`:** Required to store user-created cookie snapshots, active session indicators, filter state, and UI language preference (EN/VI) locally in `chrome.storage.local`.
- **`activeTab`:** Required to identify the currently open tab's URL/hostname when the user opens the popup so the extension can display and manage cookies for that site.
- **`host_permissions` (`<all_urls>`):** Required because browser `cookies` API calls require matching host permissions to inspect, save, restore, or export/import cookies across whichever websites the user visits, including full-browser local backup and restore. All access happens locally on user action—no background scraping and no network requests are performed.

---

## 4. Privacy Practices & Data Disclosure

- **Does the extension collect or transmit user data to external servers?** **No.**
- **Data processed locally on-device:** Authentication/session cookies and current tab URL (only when invoked by the user).
- **Sold to third parties / used for ads / creditworthiness?** **No.**
- **Remote code execution?** **No.** (100% self-contained JS/CSS/HTML using native Web Crypto API — zero external dependencies.)
- **Limited Use certification:** Check **YES** (data is used strictly to deliver the single purpose described above).
- **Firefox `data_collection_permissions`:** Declared in Firefox manifest as `"required": ["none"]` because zero data leaves the browser.

---

## 5. Long Description (EN)

Cookie Manager - Local Session & Backup is a lightweight, 100% offline browser extension for inspecting, saving, switching, and backing up website cookies directly on your device.

### Key Features
- **Saved Session Snapshots:** Save the current website's cookies as named snapshots, group them by domain, filter by the active site, switch accounts in one click, or export/import individual `.json` files.
- **Live Cookie Inspector:** Search cookies by name, value, or domain; inspect `Secure`, `HttpOnly`, `Session`, and `Partitioned` flags; expand long values; copy single cookies or the entire `Cookie` header (`name=value; ...`); delete specific cookies; or sign out in one click.
- **Encrypted Local Backups (.bak):** Export all browser cookies and saved snapshots into a single local file. Optionally protect it with **AES-256-GCM** encryption powered by the browser's native Web Crypto API (**PBKDF2-SHA256**, 310,000 iterations).
- **100% Offline & Private:** Zero cloud servers, zero analytics, zero remote scripts, and zero third-party JS dependencies.
- **Bilingual UI (EN / VI):** Automatically follows your browser language on first launch, with an instant EN/VI switch in the header.
- **Local Storage Monitor:** Displays how much local extension storage is used and warns before reaching browser quota limits.

### Security Note
Never share exported cookie files or decrypted backups with untrusted parties, as cookies can contain active login sessions.

---

## 6. Long Description (VI)

Cookie Manager - Quản Lý & Sao Lưu Cục Bộ là tiện ích trình duyệt gọn nhẹ, hoạt động 100% ngoại tuyến giúp bạn xem, lưu, chuyển đổi và sao lưu cookie ngay trên thiết bị.

### Tính năng nổi bật
- **Snapshot phiên cookie:** Lưu cookie của trang đang mở theo tên, nhóm theo tên miền, lọc theo trang hiện tại, chuyển đổi tài khoản nhanh chỉ với 1 lần nhấn hoặc nhập/xuất file `.json`.
- **Xem cookie thời gian thực:** Tìm kiếm nhanh theo tên, giá trị hoặc domain; hiển thị cờ `Secure`, `HttpOnly`, `Session`, `Partitioned`; mở rộng giá trị dài; sao chép từng cookie hoặc toàn bộ chuỗi `Cookie` header (`name=value; ...`); xoá chính xác từng cookie hoặc đăng xuất nhanh.
- **Sao lưu mã hoá cục bộ (.bak):** Xuất toàn bộ cookie trình duyệt và snapshot ra một file duy nhất, tuỳ chọn bảo vệ bằng chuẩn **AES-256-GCM** dùng Web Crypto API gốc của trình duyệt (**PBKDF2-SHA256**, 310.000 vòng lặp).
- **100% ngoại tuyến & riêng tư:** Không máy chủ ngoài, không theo dõi, không chạy mã từ xa và không kèm thư viện JS bên thứ ba.
- **Giao diện song ngữ (EN / VI):** Tự nhận diện ngôn ngữ trình duyệt lần đầu mở và cho phép chuyển đổi nhanh ngay trên thanh tiêu đề.
- **Theo dõi dung lượng cục bộ:** Hiển thị dung lượng lưu trữ đã dùng và cảnh báo khi gần đạt giới hạn của trình duyệt.

---

## 7. Build Packages & Visual Assets

- Chrome & Edge package: `dist/cookie-manager-chrome-edge-v7.6.0.zip`
- Firefox AMO package: `dist/cookie-manager-firefox-v7.6.0.zip`
- Store screenshots (1280×800, 24-bit PNG, no alpha): `store-assets/screenshots/screenshot-1..5-*.png`
- Small Promo Tile (440×280, Chrome & Edge): `store-assets/promo-small-440x280.png`
- Marquee Promo Tile (1400×560, Chrome & Edge): `store-assets/promo-marquee-1400x560.png`
- Edge Store Logo (300×300 PNG): `store-assets/edge-logo-300x300.png`
- Firefox/Chrome Icon (128×128 PNG, 96×96 artwork + 16px transparent margin): `icons/logo-128.png`
