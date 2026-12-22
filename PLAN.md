# Plan: các app còn lại cho Amazfit Bip 6

**Trạng thái 22/12/2026:** dev-focus và lunar-calendar lên 3.1.0, claude-monitor 3.0.3 (mã mới 27112), pr-radar giữ 3.0.0, terminal-face 2.0.0. Thêm 8 thư mục mới: water (27105), habits (27106), money (27107), fun (27113), vocab (27114), pet (27110), mac-link (27111, kèm server trên Mac), aurora-face (26616, mặt đồng hồ). Tất cả đã qua test và biên dịch, chưa thử trên đồng hồ. Cách dùng nằm trong README của từng thư mục. Phần dưới là plan ban đầu.

## Thứ tự

| Bước | Việc | Phụ thuộc | Chạy song song? |
|---|---|---|---|
| 0 | Cài `terminal-face` lên đồng hồ thật | Bạn đăng nhập Zepp, quét QR | Không. Phải qua bước này trước |
| 1 | A: Dev Focus, B: Lịch âm | Bước 0 | Có, 2 subagent |
| 2 | C: Thử mạng (spike) | Bước 0 | Có, cùng lúc với bước 1 |
| 3 | D: PR Radar, E: Claude Code Monitor | C đạt | Có, 2 subagent |
| 4 | Review chéo, bạn thử trên đồng hồ | Từng app | Theo từng app |

Bước 0 chặn mọi thứ: nếu cài qua QR không chạy thì cả 4 app đều không cài được.

## Quy ước chung (đưa vào mọi brief)

- Đọc `terminal-face/` trước: dùng lại `app.json` (target Bip 6), `utils/lunar.js`, bảng màu và font.
- Mỗi subagent chỉ sửa thư mục của mình. Không commit, không thêm dependency khi chưa hỏi.
- Bip 6: 390x450, bo góc 86, 2 nút, API_LEVEL 4.2, deviceSource 9765120 / 9765121 / 10158337.
- `appType: "app"`, mỗi app một `appId` riêng.
- Logic tách khỏi UI và có `node --test`. Xong khi test pass, `zeus build` pass, có ảnh mô phỏng.
- Subagent không tự đăng nhập, không quét QR. Phần thử trên máy thật do bạn làm.

## A. Dev Focus (`dev-focus/`) - dễ

- Pomodoro 50/10: bắt đầu, tạm dừng, bỏ qua; đếm số phiên trong ngày; nhắc đứng dậy.
- Hết giờ phải báo cả khi app đã đóng: `@zos/alarm` đánh thức App Service, App Service gọi `@zos/notification`.
  Không dùng `setTimeout` (App Service không hỗ trợ). App Service chạy một lần bị giới hạn 600 ms.
- Permission: `device:os.alarm`, `device:os.notification`.
- Lưu mốc kết thúc (timestamp), không lưu số giây còn lại, để mở lại app vẫn đúng.
- Test: chuyển trạng thái, qua nửa đêm, mở lại app sau khi hết giờ.

## B. Lịch âm (`lunar-calendar/`) - dễ

- Ngày âm hôm nay, lịch tháng, đếm ngược tới rằm, mùng một, Tết. Thêm SecondaryWidget.
- Copy `terminal-face/utils/lunar.js` (đã test). Không dùng lunar API của Zepp vì chỉ chạy khi máy để tiếng Trung.
- Test: Tết 2027 = 6/2/2027, Tết 2030 = 2/2/2030, tháng nhuận 6/2025.

## C. Thử mạng (`net-probe/`) - làm trước D và E

App nhỏ: đồng hồ -> Side Service (trên điện thoại) -> `fetch`. Tài liệu Zepp không trả lời các câu này nên phải đo:

1. `fetch` tới `http://` trong mạng LAN có được không, hay chỉ `https://`?
2. App Zepp ở nền thì Side Service còn trả lời không?
3. Một vòng mất bao lâu?

Kết quả ghi vào `net-probe/RESULT.md`. Nếu (1) không được: E cần HTTPS (ví dụ Tailscale). Nếu (2) không được: chỉ cập nhật khi mở app.

## D. PR Radar (`pr-radar/`) - vừa

- Side Service gọi GitHub API: PR chờ review, trạng thái CI của PR của bạn. Đồng hồ hiện danh sách và số đếm.
- Token fine-grained, chỉ đọc, chỉ những repo cần. Bạn tự nhập trong trang Settings của app; subagent không được đọc hay ghi token.
- Tài liệu không nói `settingsStorage` có mã hóa không, nên đặt hạn token ngắn.
- Test với JSON giả: danh sách rỗng, token hết hạn, bị rate limit, mất mạng.

## E. Claude Code Monitor (`claude-monitor/`) - khó

- Mac: hook của Claude Code ghi trạng thái phiên (đang chạy / xong / chờ trả lời) vào server Node nhỏ, có token.
- Đồng hồ: danh sách phiên; rung khi có phiên chờ trả lời, nếu C cho thấy chạy nền được.
- Chỉ gửi tên project và trạng thái. Không gửi prompt, code hay đường dẫn file.
- Không mở server ra internet công khai. Sửa `~/.claude/settings.json` phải hỏi trước.
- Tra tài liệu hook hiện hành trước khi viết.

## Bạn cần quyết

- D: repo công ty có cho dùng token cá nhân kiểu này không?
- E: Mac và điện thoại có dùng chung WiFi không, và có chấp nhận cài Tailscale nếu cần không?

## Câu lệnh để bắt đầu (sau khi bước 0 chạy được)

> Đọc PLAN.md. Chạy 3 subagent song song cho A, B, C theo đúng quy ước chung. Khi xong, tự kiểm tra test và build của từng cái rồi báo lại.
