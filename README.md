# Cookie Manager

<p align="center"><img src="icons/logo-128.png" alt="Cookie Manager" width="96"></p>

A local-first Chromium Manifest V3 extension for managing cookies on websites you are authorized to access. English is the default interface language; Vietnamese remains available.

[Tiếng Việt](README-VI.md)

![Cookie Manager screenshot](screenshot-1280x800.png)

## Features

- Inspect, filter, edit and delete cookies for the current website.
- Manage local snapshots and password-protected AES-256 encrypted backups.
- Local processing, English/Vietnamese language switch and a compact interface.

Cookie data may include sensitive session information. Keep backups private and never share active session cookies.

## Installation

Clone or download this repository, open chrome://extensions, enable Developer mode and use Load unpacked to select the directory containing manifest.json. Alternatively, extract the included extension ZIP and load that directory.

## Project structure

- manifest.json: extension configuration and permissions.
- popup.html / popup.js: user interface and local management logic.
- background.js: service worker.
- _locales/: English and Vietnamese strings.
- assets/ and icons/: local resources.

## Privacy and permissions

The extension requires cookies, storage and activeTab permissions and host access for supported websites. Review permissions before installation. No cloud service is required.

## License

MIT. Maintained by [lowji194](https://github.com/lowji194).
