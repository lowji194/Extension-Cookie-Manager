# Privacy Policy — Cookie Manager

Last updated: December 31, 2026 · Version 7.7.1

Cookie Manager is **local-first with optional AES-256-GCM encrypted GitHub Gist backup**. The developer operates no server for this extension. There are no analytics, advertising, trackers, remote scripts, or sales of user data.

## Data on your device

- `cookies` and `<all_urls>` let you inspect, copy, save, restore and delete website cookies, including partitioned cookies. Cookies may contain login credentials, identifiers, website activity and sensitive personal information.
- `activeTab` identifies the website being managed. The extension does not access browser history through a history API.
- `storage.local` holds snapshots, language/filter preferences and sync settings. Optional GitHub sign-in stores a separate `githubAuth` record containing the OAuth access token and GitHub username. The token is used only to authenticate to GitHub; it is excluded from cookie exports, `.bak` files and Gist backup payloads. Extension storage has no additional operating-system encryption layer for this token.
- Sync encryption passwords can be held in background memory or optionally in `storage.session` for the browser session. They are never saved in `storage.local`, put in a backup, or transmitted. A browser restart requires re-entering the password. Local `.bak` passwords are used only for that export.

## Optional GitHub transmission

GitHub sign-in, automatic sync and inclusion of all browser cookies are optional. Automatic sync and full-browser inclusion default to OFF. Local cookie management and file export work without GitHub.

When you choose GitHub sign-in, your browser directly contacts `github.com` for OAuth Device Flow (`gist` scope, no client secret), then `api.github.com` for your account identity and to find your Cookie Manager backup by its dedicated filename. Other applications’ Gists are not selected or modified. GitHub receives the OAuth request, authorization token, IP address and normal connection metadata. There is no developer server in this flow.

When you manually upload or enable automatic sync with a usable encryption password, the browser sends only an **encrypted** backup to your personal Secret Gist through `api.github.com`. By default, only saved snapshots are included. Including all browser cookies requires a separate opt-in. Downloads use `api.github.com` and, for truncated files, `gist.githubusercontent.com`. Authentication tokens are sent only to approved GitHub API/raw-content endpoints and are never included in backup content.

The backup is optionally gzip-compressed, then encrypted on-device with **PBKDF2-SHA256 (310,000 iterations), AES-256-GCM, a fresh 16-byte salt and 12-byte IV**. A Secret Gist is unlisted, not private: anyone who obtains the URL may access its ciphertext. GitHub sees backup size, timestamps and connection metadata, but this backup feature does not send plaintext cookie backups or the encryption password. Protect your password and Gist URL.

Automatic sync is event-driven with a short debounce after snapshot changes. It is not an always-running scheduled backup service. Browser suspension, offline conditions, missing session passwords or denied consent can defer it until the extension runs again. Remote snapshots are merged on explicit action, retaining newer local snapshots.

## Consent, control and deletion

Firefox declares optional categories `authenticationInfo`, `browsingActivity`, `websiteActivity` and `personallyIdentifyingInfo`, and requests consent before GitHub transmission. Local features work without this consent. Revoke it in Firefox's Permissions and Data settings.

You can disable automatic sync, disconnect the Gist, sign out to remove local GitHub authentication/session sync secrets, delete snapshots or uninstall. **Signing out, disconnecting or uninstalling does not delete an existing Gist or its revision history.** Delete it yourself on GitHub if desired. GitHub retention follows [GitHub's Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

Local `.json` and `.bak` files remain where you save them. Local `.bak` encryption is optional; plaintext files may contain active login sessions. Data is not sold or used for ads, creditworthiness or unrelated purposes. Optional transmission provides only the backup feature you select, subject to Chrome Web Store Limited Use requirements.

## Contact

Developer: Nguyễn Thế Lợi
Website: https://theloi.io.vn/
Repository: https://github.com/lowji194/Extension-Cookie-Manager

---

# Chính sách bảo mật — Cookie Manager

Cập nhật: 31/12/2026 · Phiên bản 7.7.1

Cookie Manager **ưu tiên cục bộ, tùy chọn sao lưu GitHub Gist mã hóa AES-256-GCM**. Nhà phát triển không vận hành máy chủ cho tiện ích, không theo dõi, quảng cáo hoặc bán dữ liệu.

Cookie, snapshot, URL trang đang quản lý và tùy chọn giao diện được xử lý trong trình duyệt. Cookie có thể chứa phiên đăng nhập, định danh và thông tin cá nhân. Khi bạn tự đăng nhập GitHub, token OAuth và tên tài khoản được lưu riêng trong `githubAuth` tại `storage.local`. Token chỉ dùng để xác thực với GitHub, không nằm trong file xuất hoặc nội dung sao lưu Gist. Token không được mã hóa thêm bằng khóa hệ điều hành.

Đồng bộ tự động và sao lưu toàn bộ cookie trình duyệt mặc định **tắt**. Khi bạn đăng nhập, trình duyệt liên hệ trực tiếp `github.com` và `api.github.com`, không qua máy chủ nhà phát triển. Sau đăng nhập, tiện ích tự tìm bản sao lưu theo tên file riêng của Cookie Manager, không chọn hoặc sửa Gist OpenKey. GitHub nhận thông tin OAuth, địa chỉ IP và thông tin kết nối thông thường. Khi bạn chọn tải lên hoặc bật tự động đồng bộ, chỉ bản sao lưu **đã mã hóa** được gửi tới Secret Gist cá nhân. Mặc định chỉ gồm snapshot; toàn bộ cookie cần lựa chọn riêng. Khi tải file lớn, tiện ích có thể truy cập thêm `gist.githubusercontent.com`.

Dữ liệu được nén gzip nếu có hỗ trợ, rồi mã hóa tại máy bằng **PBKDF2-SHA256 310.000 vòng và AES-256-GCM**, salt ngẫu nhiên 16 byte, IV ngẫu nhiên 12 byte. Mật khẩu không được gửi đi, không ghi vào `storage.local` hoặc bản sao lưu. Tùy chọn nhớ mật khẩu chỉ dùng `storage.session` trong phiên trình duyệt; khởi động lại cần nhập lại. Secret Gist không được niêm yết, không phải kho riêng tư: người có URL vẫn có thể xem bản mã. GitHub thấy kích thước, thời gian cập nhật và thông tin kết nối, không nhận mật khẩu hoặc cookie rõ từ tính năng sao lưu này.

Tự đồng bộ chạy theo sự kiện thay đổi snapshot, không phải lịch sao lưu luôn chạy. Trình duyệt ngủ, mất mạng hoặc thiếu mật khẩu có thể làm hoãn đồng bộ đến khi tiện ích hoạt động lại. Bản từ xa được gộp khi bạn yêu cầu, giữ snapshot cục bộ mới hơn.

Firefox yêu cầu đồng ý riêng trước khi truyền các nhóm dữ liệu tùy chọn: xác thực, hoạt động duyệt web, hoạt động website và định danh cá nhân. Bạn có thể thu hồi trong phần Quyền và dữ liệu. Các tính năng cục bộ vẫn dùng được khi không đồng ý.

Bạn có thể tắt đồng bộ, ngắt Gist, đăng xuất để xóa xác thực GitHub và bí mật đồng bộ của phiên, xóa snapshot hoặc gỡ tiện ích. **Các thao tác này không xóa Gist hoặc lịch sử trên GitHub**; hãy tự xóa nếu cần. File `.json` và `.bak` trên máy không tự bị xóa. Mã hóa file `.bak` cục bộ là tùy chọn; file không mã hóa có thể chứa phiên đăng nhập. Dữ liệu không được bán hoặc dùng ngoài tính năng bạn chọn.

Tác giả: Nguyễn Thế Lợi · https://theloi.io.vn/
Mã nguồn: https://github.com/lowji194/Extension-Cookie-Manager
