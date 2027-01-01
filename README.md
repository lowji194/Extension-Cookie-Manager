> v7.7.1: Optional GitHub Gist sync is OFF by default and always encrypts remote backups with AES-256-GCM. GitHub sign-in is preconfigured using a dedicated Cookie Manager OAuth App. No app/key setup is needed; the encrypted backup is found automatically. See [PRIVACY.md](PRIVACY.md) and [STORE_LISTING.md](STORE_LISTING.md) for consent, setup and release steps. Local cookie collection includes partitioned cookies.

# Cookie Manager

<p align="center"><img src="icons/logo-128.png" alt="Cookie Manager icon" width="96"></p>

[![Manifest](https://img.shields.io/badge/Manifest-V3-blue)](manifest.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

A local-first Chromium extension for inspecting and managing cookies on sites you control or are authorized to test. It includes a bilingual interface, local snapshots and password-protected backups.

[Tiếng Việt](README-VI.md) · [Issues](https://github.com/lowji194/Extension-Cookie-Manager/issues)

![Cookie Manager interface with demo data](docs/screenshots/cover.png)

[Saved snapshots](docs/screenshots/saved.png) · [Current site](docs/screenshots/live.png) · [Local backup](docs/screenshots/backup.png)

## Features

| Workspace | Capabilities |
| --- | --- |
| Live cookies | Inspect cookie attributes, search entries, edit and delete cookies |
| Saved snapshots | Organize local snapshots for authorized testing and recovery |
| Backups | Password-protected AES-256 encrypted backup files |
| Localization | English by default, with a Vietnamese language switch |
| Appearance | Compact light interface and local assets |

## Installation

1. Clone the repository or download the source ZIP.
2. Open chrome://extensions in a Chromium browser (or edge://extensions in Edge).
3. Enable Developer mode and select Load unpacked.
4. Select the folder containing manifest.json.
5. Pin Cookie Manager to the toolbar if desired.

A packaged archive, [cookie-manager-autosave.zip](cookie-manager-autosave.zip), is also included. Extract it before using Load unpacked.

## Usage

Open the extension on a site you own or have permission to test. Use the live view to inspect the site's cookies and the saved view to manage local snapshots. Review the domain and cookie scope before making changes; removing a session cookie may sign you out.

Use a strong, unique passphrase for encrypted backups. Keep backup files private and do not share active browser session material with anyone. Test recovery on a disposable browser profile before relying on a backup.

## Privacy and permissions

| Permission | Purpose |
| --- | --- |
| cookies | Inspect and manage cookie entries |
| storage | Store local preferences and snapshots |
| activeTab | Identify the active browser tab |
| Host access | Permit cookie management for supported websites |

The project is local-first, with optional encrypted backup sent directly to the user's GitHub Secret Gist and no developer-hosted backend. Local storage is not a substitute for an audited secrets vault; extensions and malware with sufficient access may still pose a risk.

## Source layout

| Path | Purpose |
| --- | --- |
| manifest.json | Manifest V3 configuration |
| background.js | Extension service worker |
| popup.html / popup.js | Popup and interaction logic |
| _locales/ | English and Vietnamese messages |
| assets/ | Local styles and bundled assets |
| icons/ | Extension icon assets |

## Development and support

Load the unpacked source, inspect the service worker from the extensions page and reload after changing code. Verify the popup and language switch using a disposable profile and non-sensitive test cookies.

If reporting a bug, provide the browser version, extension version, steps to reproduce and redacted error messages. Never attach actual cookie values, session tokens or unredacted backups.

## Limitations

Cookie access depends on the browser's permission model, cookie partitioning and website behavior. Restoring cookies cannot guarantee that an expired or revoked session will work.

## Detailed feature reference

### Live cookie view

The live list displays cookie attributes including Secure, HttpOnly and SameSite. Search by name, value or domain; edit or remove individual entries where browser permissions allow. Clearing session cookies can sign you out. The original interface also provides a header-copy control for authorized debugging; copied cookie values can grant account access and must be treated as credentials.

### Saved snapshots and encrypted backups

Snapshots are organized by website and can be named or updated. The backup workspace supports password-protected AES-256 backup files, restoring selected local data and reviewing the backup summary before restoration. Test recovery with synthetic cookies in a separate browser profile. Keep the passphrase and backup private.

### Language and appearance

The English/Vietnamese switch updates labels, notifications and supporting text. English is the initial language; existing user preferences are respected. The compact light popup is designed around the original 430px layout.

## Full package layout

```text
Extension-Cookie-Manager/
├── _locales/
│   ├── en/messages.json
│   └── vi/messages.json
├── assets/                  # Local styles and bundled libraries
├── icons/
│   ├── logo-16.png
│   ├── logo-32.png
│   ├── logo-48.png
│   └── logo-128.png
├── background.js            # Service worker
├── manifest.json            # Manifest V3 permissions
├── popup.html               # Popup markup
├── popup.js                 # UI, snapshot and backup logic
├── cookie-manager-autosave.zip
└── screenshot-1280x800.png
```

## Installation alternatives

### Source checkout

```bash
git clone https://github.com/lowji194/Extension-Cookie-Manager.git
```

In Chrome, Edge or Brave, enable Developer mode on the extension management page and select the checkout root containing manifest.json. Pin the toolbar icon.

### Packaged version

Download the included archive, extract it to a permanent directory and select the extracted manifest directory using Load unpacked. A packaged ZIP is not proof of Chrome Web Store approval. Check its version and contents before installation.

## License

[MIT](LICENSE). Maintained by [lowji194](https://github.com/lowji194).

## Support the project

If this project is useful, consider starring the repository, reporting issues or supporting ongoing development.

---

## ☕ Buy me a coffee

If you find this project useful, consider buying me a coffee to support its maintenance and development. Thank you!

<div align="center">
<a href="https://theloi.io.vn/pay/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://theloi.io.vn/pay/embed/header-dark.svg?lang=en"><img src="https://theloi.io.vn/pay/embed/header-light.svg?lang=en" alt="Support open source" width="100%"></picture></a>

<a href="https://theloi.io.vn/pay/?tier=banh-mi"><picture><source media="(prefers-color-scheme: dark)" srcset="https://theloi.io.vn/pay/embed/banh-mi-dark.svg?lang=en"><img src="https://theloi.io.vn/pay/embed/banh-mi-light.svg?lang=en" alt="Treat a banh mi – 10,000 VND" width="48%"></picture></a>
<a href="https://theloi.io.vn/pay/?tier=ca-phe"><picture><source media="(prefers-color-scheme: dark)" srcset="https://theloi.io.vn/pay/embed/ca-phe-dark.svg?lang=en"><img src="https://theloi.io.vn/pay/embed/ca-phe-light.svg?lang=en" alt="Buy a coffee – 25,000 VND" width="48%"></picture></a>

<a href="https://theloi.io.vn/pay/?tier=pho"><picture><source media="(prefers-color-scheme: dark)" srcset="https://theloi.io.vn/pay/embed/pho-dark.svg?lang=en"><img src="https://theloi.io.vn/pay/embed/pho-light.svg?lang=en" alt="Treat a bowl of pho – 50,000 VND" width="48%"></picture></a>
<a href="https://theloi.io.vn/pay/?tier=bua-an"><picture><source media="(prefers-color-scheme: dark)" srcset="https://theloi.io.vn/pay/embed/bua-an-dark.svg?lang=en"><img src="https://theloi.io.vn/pay/embed/bua-an-light.svg?lang=en" alt="Treat a nice meal – 100,000 VND" width="48%"></picture></a>

<a href="https://theloi.io.vn/pay/?tier=tuy-tam"><picture><source media="(prefers-color-scheme: dark)" srcset="https://theloi.io.vn/pay/embed/tuy-tam-dark.svg?lang=en"><img src="https://theloi.io.vn/pay/embed/tuy-tam-light.svg?lang=en" alt="Custom support" width="48%"></picture></a>

<a href="https://theloi.io.vn/pay/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://theloi.io.vn/pay/embed/footer-dark.svg?lang=en"><img src="https://theloi.io.vn/pay/embed/footer-light.svg?lang=en" alt="VietQR, PayPal and USDT" width="100%"></picture></a>
</div>
