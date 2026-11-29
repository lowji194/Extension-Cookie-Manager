# Cookie Manager

<p align="center"><img src="icons/logo-128.png" alt="Cookie Manager icon" width="96"></p>

[![Manifest](https://img.shields.io/badge/Manifest-V3-blue)](manifest.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

A local-first Chromium extension for inspecting and managing cookies on sites you control or are authorized to test. It includes a bilingual interface, local snapshots and password-protected backups.

[Tiếng Việt](README-VI.md) · [Issues](https://github.com/lowji194/Extension-Cookie-Manager/issues)

![Cookie Manager interface](screenshot-1280x800.png)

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

The project is designed for local use without a remote service. Local storage is not a substitute for an audited secrets vault; extensions and malware with sufficient access may still pose a risk.

## Source layout

| Path | Purpose |
| --- | --- |
| manifest.json | Manifest V3 configuration |
| background.js | Extension service worker |
| popup.html / popup.js | Popup and interaction logic |
| _locales/ | English and Vietnamese messages |
| assets/ | Local styles and bundled dependencies |
| icons/ | Extension icon assets |

## Development and support

Load the unpacked source, inspect the service worker from the extensions page and reload after changing code. Verify the popup and language switch using a disposable profile and non-sensitive test cookies.

If reporting a bug, provide the browser version, extension version, steps to reproduce and redacted error messages. Never attach actual cookie values, session tokens or unredacted backups.

## Limitations

Cookie access depends on the browser's permission model, cookie partitioning and website behavior. Restoring cookies cannot guarantee that an expired or revoked session will work.

## License

[MIT](LICENSE). Maintained by [lowji194](https://github.com/lowji194).
