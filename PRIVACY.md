# Privacy Policy — Cookie Manager - Local Session & Backup

**Last updated:** December 25, 2026

Cookie Manager - Local Session & Backup ("the Extension") is a **100% local, offline browser extension**. It does **not** operate any remote server, cloud backend, analytics service, or third-party tracker.

## 1. Data Access & Processing
The Extension accesses browser data strictly when you interact with it:
- **Cookies (`cookies` permission & `<all_urls>` host permission):** Used to display cookies for the active website, save/restore cookie snapshots you create, sign out of the active website, and export/restore full browser cookie backups on your device.
- **Active tab URL (`activeTab` permission):** Used to detect the current website domain so the Extension can group snapshots and list relevant cookies.
- **Local storage (`storage` permission):** Used to store your saved cookie snapshots, active snapshot indicator, filter toggle, and language preference (EN/VI) exclusively inside your browser's `chrome.storage.local` / `browser.storage.local`.

## 2. Zero Data Collection or Transmission
- **No external transmission:** Cookie values, browsing history, URLs, and passwords **never leave your device**.
- **No third-party sharing or selling:** We do not collect, sell, rent, or transfer user data to any third party, ad network, or analytics platform.
- **Encryption:** When you set a password while exporting a `.bak` backup file, the Extension encrypts the file entirely on-device using the browser's native Web Crypto API (**PBKDF2-SHA256** with 310,000 iterations + **AES-256-GCM**). Your password is never stored or transmitted.

## 3. Data Control & Deletion
- You can delete individual cookies, saved snapshots, or all Extension data at any time through the popup UI or by uninstalling the Extension.
- Exported `.json` and `.bak` files are saved only to the location you choose on your computer and are your responsibility to keep safe.

## 4. Chrome Web Store Limited Use Compliance
The Extension's use and transfer of information received from browser APIs adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements.

## 5. Contact
Developer: Nguyễn Thế Lợi  
Website: https://theloi.io.vn/  
Repository: https://github.com/lowji194/Extension-Cookie-Manager

---

# Chính sách Bảo mật — Cookie Manager - Quản Lý & Sao Lưu Cục Bộ

**Cập nhật lần cuối:** 25/12/2026

Tiện ích **Cookie Manager - Quản Lý & Sao Lưu Cục Bộ** hoạt động **100% cục bộ và ngoại tuyến**. Tiện ích **không** sử dụng máy chủ ngoài, lưu trữ đám mây, công cụ phân tích hay theo dõi người dùng.

## 1. Dữ liệu truy cập và mục đích sử dụng
Tiện ích chỉ truy cập dữ liệu trình duyệt khi bạn chủ động thao tác:
- **Cookie (`cookies` và `<all_urls>`):** Hiển thị cookie của trang đang mở, lưu/khôi phục các bản snapshot do bạn tạo, đăng xuất nhanh khỏi trang hiện tại và xuất/khôi phục file sao lưu toàn trình duyệt ngay trên thiết bị.
- **URL tab hiện tại (`activeTab`):** Xác định tên miền đang mở để nhóm snapshot và lọc cookie liên quan.
- **Bộ nhớ cục bộ (`storage`):** Lưu snapshot, tuỳ chọn lọc và ngôn ngữ hiển thị (EN/VI) ngay trong bộ nhớ cục bộ của trình duyệt (`storage.local`).

## 2. Cam kết không thu thập hoặc gửi dữ liệu ra ngoài
- Giá trị cookie, địa chỉ website và mật khẩu sao lưu **không bao giờ rời khỏi máy tính của bạn**.
- Tiện ích không bán, chia sẻ hay chuyển dữ liệu cho bất kỳ bên thứ ba nào.
- Khi bạn đặt mật khẩu cho file sao lưu `.bak`, dữ liệu được mã hoá trực tiếp trên thiết bị bằng **Web Crypto API (PBKDF2-SHA256 310.000 vòng + AES-256-GCM)**. Mật khẩu không được lưu lại.

## 3. Kiểm soát và xoá dữ liệu
Bạn có thể xoá từng cookie, từng snapshot hoặc toàn bộ dữ liệu bất kỳ lúc nào ngay trong giao diện tiện ích hoặc bằng cách gỡ cài đặt tiện ích.

## 4. Liên hệ
Tác giả: Nguyễn Thế Lợi  
Website: https://theloi.io.vn/  
Mã nguồn: https://github.com/lowji194/Extension-Cookie-Manager
