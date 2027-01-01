# Store Listing & Submission Kit — Cookie Manager v7.7.1

Local packaging only. Do not submit these packages or publish policy changes until the pending v7.6.0 reviews are complete. No Store dashboard action or git push is part of this implementation.

## 1. Core metadata

- Name EN: `Cookie Manager - Local Session & Backup`
- Name VI: `Cookie Manager - Quản Lý & Sao Lưu Cục Bộ`
- Version: `7.7.1`
- Category: Developer Tools / Productivity (Privacy & Security on Firefox as appropriate).
- Description EN: `Manage cookies locally with optional AES-256-GCM encrypted GitHub Gist backup.`
- Description VI: `Quản lý cookie cục bộ, tùy chọn sao lưu GitHub Gist mã hóa AES-256-GCM.`
- Homepage: https://github.com/lowji194/Extension-Cookie-Manager
- Support: https://github.com/lowji194/Extension-Cookie-Manager/issues
- Privacy policy: https://github.com/lowji194/Extension-Cookie-Manager/blob/main/PRIVACY.md

Verify the published policy URL and its content before submitting v7.7.1. The local policy has been updated; this task does not publish it.

## 2. Single purpose

Manage, inspect, save and restore browser cookies and sessions locally, with optional encrypted backup to the user's own GitHub Secret Gist. Local features remain usable without a GitHub account.

## 3. Permission justifications

- `cookies`: Read, inspect, copy, save, restore and delete website cookies, including partitioned cookies. Full-browser backup occurs only when selected.
- `storage`: Keep snapshots, preferences and sync metadata locally; keep GitHub credentials separately. A remembered encryption password uses session storage only.
- `activeTab`: Identify the website selected when the user opens the popup.
- `<all_urls>`: The browser cookie API requires matching host access for arbitrary websites. Also covers explicitly selected GitHub OAuth/API/raw-content backup requests.
- No `alarms` permission, no remotely hosted JavaScript, no runtime third-party JS dependency, no analytics or advertising services.

## 4. Privacy Practices for Chrome Web Store / Edge

For v7.7.1, do **not** declare that no user data is ever transmitted. Describe optional direct GitHub transmission and link the updated policy. Check the exact current dashboard wording when submitting.

- Authentication information: cookies/session credentials may be present in encrypted backups; the GitHub OAuth token authenticates directly to GitHub, is stored separately and is never exported as backup content.
- Web/website activity and identifying information: snapshots can contain site domains, activity/session identifiers and personal identifiers. These are local by default, and backup contents are encrypted before optional transmission.
- GitHub receives request/connection metadata, account identity and OAuth requests. It stores only ciphertext for the cookie backup feature. Secret Gists are unlisted, not private.
- Automatic sync defaults OFF. Including all browser cookies defaults OFF. Manual upload requires explicit action and a separate encryption password. User consent and the selected single purpose control the optional transfer.
- No sale, advertising, creditworthiness use, unrelated transfer or developer-hosted backend. Data use follows the Chrome Web Store User Data Policy and Limited Use requirements. Do not make unsupported promises that GitHub collects no connection metadata.
- Disconnecting/signing out does not delete the Gist or revisions. Users delete remote backups through GitHub; local exports remain on their computer.

## 5. Firefox consent declaration

The Firefox package uses `browser_specific_settings.gecko.data_collection_permissions` with:

```json
{
  "required": ["none"],
  "optional": ["authenticationInfo", "browsingActivity", "websiteActivity", "personallyIdentifyingInfo"]
}
```

This replaces the old **none-only** declaration. Mozilla's current schema requires `required: ["none"]` when all transmission is optional, together with `optional`; removing `required` is not the documented optional-only configuration. The popup requests optional consent from a user action, and GitHub network activity is gated by consent. Local features need no optional consent. Desktop Firefox minimum remains 140, which supports the built-in consent experience.

Source: https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/ (checked December 31, 2026).

## 6. Long description EN

Cookie Manager is local-first with optional AES-256-GCM encrypted GitHub Gist backup.

- Save named cookie snapshots per site and switch sessions.
- Inspect, search, copy and delete cookies, including partitioned cookies and cookies on different paths.
- Import/export snapshot JSON and full browser `.bak` files. Optional local `.bak` encryption uses PBKDF2-SHA256 with 310,000 iterations and AES-256-GCM.
- Optionally sign in to GitHub using Device Flow and back up saved snapshots to a personal Secret Gist. Remote backups always require on-device encryption. Including all browser cookies is a separate choice.
- Enable event-driven automatic sync after snapshot changes, or manually upload/download and merge. Browser suspension, missing passwords and network conditions can defer automatic work until the extension runs again. No always-running scheduled backup guarantee.
- English and Vietnamese interface. No developer server, analytics, remote scripts or third-party runtime JS dependencies.

Exported cookies can grant account access. Protect files and passwords. A Secret Gist is unlisted; its URL is not an encryption key. GitHub sign-in and local features work independently.

## 7. Mô tả tiếng Việt

Cookie Manager ưu tiên lưu cục bộ, tùy chọn sao lưu GitHub Gist mã hóa AES-256-GCM.

- Lưu snapshot theo website, chuyển phiên đăng nhập, tìm kiếm và sao chép cookie.
- Đọc cả cookie thường và cookie phân vùng, giữ cookie trùng tên ở đường dẫn khác nhau.
- Nhập/xuất JSON và sao lưu `.bak`; mã hóa file cục bộ là tùy chọn.
- Đăng nhập GitHub bằng Device Flow; dữ liệu sao lưu từ xa bắt buộc mã hóa tại máy bằng mật khẩu riêng. Mặc định chỉ có snapshot, toàn bộ cookie là tùy chọn riêng.
- Tự đồng bộ theo sự kiện khi bạn bật, hoặc tải lên/tải về và gộp thủ công. Trình duyệt ngủ hoặc thiếu mật khẩu có thể làm hoãn đến lần tiện ích hoạt động tiếp theo.
- Giao diện EN/VI, không máy chủ nhà phát triển, không theo dõi hoặc quảng cáo.

## 8. Reviewer Notes

1. The GitHub feature is opt-in and local management remains functional without it. Auto sync and full-browser inclusion default OFF.
2. OAuth uses GitHub Device Flow with only `gist` scope. There is no `client_secret` in the extension. `GITHUB_OAUTH_CLIENT_ID` is preconfigured for the separate Cookie Manager OAuth App, with Device Flow enabled. End users only sign in; no client ID, client secret or API key entry is needed.
3. A backup password of at least 8 characters is mandatory before Gist upload. Native Web Crypto uses PBKDF2-SHA256 (310,000 iterations) and AES-256-GCM with random 16-byte salt and 12-byte IV. Native gzip compression is used when available.
4. A Secret Gist contains one ciphertext file, `cookie-manager-backup.enc.json`, with the `CMGIST1` envelope. There is no companion plaintext cookie file. GitHub tokens/passwords are not backup content.
5. Large/truncated downloads use approved `gist.githubusercontent.com` raw endpoints. Device OAuth uses `github.com`; authenticated APIs use `api.github.com`.
6. Sync defaults to snapshots. Conflict checks precede writes; explicit download merges retain newer local snapshots. The extension uses no new alarm/scheduler permission.
7. For review, first verify local behavior without OAuth. For live sync, use the preconfigured app and sign in with a reviewer-owned GitHub account with synthetic cookies. The extension automatically finds its own encrypted backup by filename. Do not supply real user session cookies in review notes.

## 9. Release checklist (manual after v7.6.0 approval)

1. The separate Cookie Manager OAuth App is already registered and Device Flow is enabled. Public Client ID is baked into the source; users do not create apps or enter keys. App settings: https://github.com/settings/applications/4164176 . The callback points to the project repository and is unused by Device Flow.
2. Live `POST /login/device/code` returned HTTP 200 for the new app. Account authorization, token exchange and actual Gist upload/download remain user opt-in and were not performed on real cookie data.
3. Rebuild with `python scripts/package.py` after any future source/configuration change. Test sign-in/upload/download with synthetic cookies before Store submission.
4. After v7.6.0 is approved, publish the updated `PRIVACY.md`; verify the public policy URL.
5. Update CWS/Edge privacy disclosures and AMO optional consent metadata, then submit the configured v7.7.1 ZIPs. Keep v7.6.0 queued packages unchanged.

GitHub Backup follows the OpenKey workflow: cached Gist first, then an account-wide paginated search for the application-specific filename, then PATCH an existing backup or POST a new Secret Gist if none exists. Cookie Manager uses `cookie-manager-backup.enc.json` / `CMGIST1`; it never selects or modifies OpenKey's `openkey-studio-sync.json`. OAuth Client ID and Gist ID are separate concepts; Gist separation is enforced by filename/schema, not by OAuth App ID.

The compact interface presents one sign-in action before connection, one encryption-password step, then two primary actions (Back up now / Restore) and an auto-backup switch. Full-browser cookies, password re-entry, alternate backup linking, viewing the Gist and disconnection are collapsed under Options.

Dashboards for the later manual step: https://chrome.google.com/webstore/devconsole · https://partner.microsoft.com/en-us/dashboard/microsoftedge/overview · https://addons.mozilla.org/developers/
