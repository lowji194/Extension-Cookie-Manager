#!/usr/bin/env python3
"""Package clean release ZIPs for Chrome/Edge and Firefox (AMO)."""
from __future__ import annotations

import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"

INCLUDE_FILES = [
    "background.js",
    "popup.html",
    "popup.js",
    "assets/style.css",
    "icons/logo-16.png",
    "icons/logo-32.png",
    "icons/logo-48.png",
    "icons/logo-64.png",
    "icons/logo-128.png",
    "_locales/en/messages.json",
    "_locales/vi/messages.json",
]


def load_manifest() -> dict:
    return json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))


def write_zip(target: Path, manifest: dict) -> None:
    if target.exists():
        target.unlink()
    with zipfile.ZipFile(target, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        zf.writestr("manifest.json", json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
        for rel in INCLUDE_FILES:
            fp = ROOT / rel
            if not fp.is_file():
                raise FileNotFoundError(f"Missing required extension file: {rel}")
            zf.write(fp, arcname=rel)


def build_firefox_manifest(base: dict) -> dict:
    ff = json.loads(json.dumps(base))
    ff.pop("minimum_chrome_version", None)
    ff["background"] = {"scripts": ["background.js"]}
    ff["browser_specific_settings"] = {
        "gecko": {
            "id": "cookie-manager@theloi.io.vn",
            "strict_min_version": "140.0",
            "data_collection_permissions": {
                # Required by Mozilla for optional-only transmission.
                "required": ["none"],
                "optional": [
                    "authenticationInfo", "browsingActivity",
                    "websiteActivity", "personallyIdentifyingInfo"
                ]
            },
        }
    }
    return ff


def main() -> None:
    DIST.mkdir(parents=True, exist_ok=True)
    base_manifest = load_manifest()
    version = base_manifest["version"]

    chrome_edge_zip = DIST / f"cookie-manager-chrome-edge-v{version}.zip"
    firefox_zip = DIST / f"cookie-manager-firefox-v{version}.zip"

    write_zip(chrome_edge_zip, base_manifest)
    write_zip(firefox_zip, build_firefox_manifest(base_manifest))

    for p in (chrome_edge_zip, firefox_zip):
        size_kb = p.stat().st_size / 1024
        print(f"Built {p.name} ({size_kb:.1f} KB)")
        with zipfile.ZipFile(p) as zf:
            if zf.testzip() is not None:
                raise RuntimeError(f"Archive integrity check failed: {p.name}")
            for entry in zf.infolist():
                print(f"  {entry.filename}: {entry.file_size} bytes")


if __name__ == "__main__":
    main()
