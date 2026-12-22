# Claude Monitor

App cho Amazfit Bip 6: xem usage của Claude (5 giờ, 7 ngày), biểu đồ, tổng kết hôm nay, và phiên Claude Code nào đang chạy, đã xong, hay đang chờ bạn.

| Vuốt dọc | Có gì |
|---|---|
| Usage | Phần trăm 5 giờ và 7 ngày, giờ reset, số phiên |
| Phiên | Bấm một phiên để xem chi tiết; vuốt tiếp để xem diễn biến 8 mốc gần nhất |
| Biểu đồ 5 giờ, 7 ngày | Cửa sổ usage hiện tại, và ước tính lúc chạm 100% |
| Hôm nay | Lượt hỏi, phiên, thời gian chạy, chi phí, dòng sửa, số dự án |
| Dự án | 5 dự án tốn nhất hôm nay |
| Kết nối | Lần cuối tốt, số lỗi liên tiếp, gợi ý sửa, nút **Làm mới** và **Cài đặt** |

Vuốt phải để quay lại. Widget vuốt cho xem nhanh usage, số phiên, phiên chờ lâu nhất và tuổi của số liệu; nó chỉ hiện số app đã lưu lần cuối.

**Cài đặt** trên đồng hồ: hỏi Mac mỗi 10 đến 60 giây; rung khi phiên chờ bạn, khi phiên xong, khi usage 5 giờ hoặc 7 ngày đạt mức bạn chọn (mỗi mức một lần cho tới khi reset); ẩn hiện từng màn. **Chỉ rung khi app đang mở.**

```
hook + status line của Claude Code -> ~/.claude-monitor -> server trên Mac -> điện thoại (app Zepp) -> đồng hồ
```

Chỉ lưu và gửi: id phiên, tên thư mục project, trạng thái, thời điểm, tên model và các con số (usage, context, chi phí, thời gian, số dòng). Không có prompt, code hay đường dẫn. Mẫu usage giữ khoảng 8 ngày, mốc trạng thái 3 ngày, chi phí từng phiên 14 ngày.

## 1. Thêm hook và status line

```
node mac/setup.mjs                     # chạy thử: chỉ in phần sẽ thêm
node mac/setup.mjs --apply             # sao lưu rồi ghi vào ~/.claude/settings.json
node mac/setup.mjs --remove --apply    # gỡ đúng phần đã thêm
```

Rồi mở phiên Claude Code mới. Cần Node 24.2 và Claude Code 2.1.335 trở lên (vì có `Interrupt`).

Mọi thứ khác trong file được giữ nguyên. Nếu bạn đã có status line khác, lệnh sẽ dừng: chọn `--replace-statusline` để thay, hoặc `--keep-statusline` để chỉ thêm hook (khi đó không có usage và chi phí). `--remove` không tự khôi phục status line cũ; lấy lại từ file `.backup-...` bên cạnh. Bản sao lưu chứa mọi thứ trong settings, đừng commit nó. Dùng file khác: `--file=...`.

Nâng từ bản 1.2: hook không đổi, chỉ cần chạy lại server và cài lại app.

| Trạng thái | Khi nào |
|---|---|
| chờ bạn | Xin quyền (Claude Code báo sau khoảng 6 giây), hỏi bạn một câu, hoặc lượt chạy dừng vì lỗi API |
| đang chạy | Từ lúc bạn gửi prompt, hoặc còn subagent chạy nền |
| xong | Claude trả lời xong, hoặc bạn bấm Esc |

Usage chỉ có với gói Pro, Max hoặc Ultra, sau phản hồi đầu tiên của phiên, và chỉ mới khi Claude Code trên Mac này đang được dùng. Phiên chạy trên web không hiện ở đây.

Đóng phiên thì nó biến mất. Phiên chết đột ngột tự ẩn sau 2 giờ (đang chạy) hoặc 12 giờ (còn lại).

### Các con số được tính thế nào

- **Ước tính**: lấy tốc độ trong 1 giờ gần nhất (cửa sổ 5 giờ) hoặc 24 giờ (cửa sổ 7 ngày). Chỉ hiện khi có ít nhất 3 mẫu và đủ 20 phút, hoặc 6 giờ.
- **Chi phí**: giá API do Claude Code ước tính, không phải tiền bạn trả. Phần phát sinh quanh nửa đêm tính cho ngày có lần cập nhật kế tiếp. Phiên cũ mở lại mà máy chưa từng ghi thì chỉ tính từ lúc đó.
- **Thời gian chạy**: lúc có ít nhất một phiên đang chạy; nhiều phiên cùng lúc chỉ tính một lần.
- **Phiên**: mỗi lần `/clear` là một phiên mới. Hai thư mục trùng tên được gộp thành một dự án.

## 2. Chạy server

```
node mac/server.mjs          # chỉ máy này (127.0.0.1)
node mac/server.mjs --lan    # mở cho mạng LAN, in ra URL để dùng
```

Lần đầu server in token; sau đó xem trong `~/.claude-monitor/token`. Đổi token: xóa file đó rồi chạy lại server. Đổi cổng: `--port=9000`. Ctrl+C để dừng.

Server phải chạy suốt thì đồng hồ mới có số mới: tắt terminal là đồng hồ chỉ còn số cũ. Server chỉ đọc, cần token, và với `--lan` chỉ nghe trên IP Wi-Fi của Mac, không mở ra internet.

### Chạy ngầm, không cần mở terminal (tuỳ chọn)

macOS tự chạy server mỗi lần đăng nhập và bật lại nếu nó tắt. Tạo `~/Library/LaunchAgents/local.claude-monitor.plist`, thay hai đường dẫn bằng kết quả của `command -v node` và đường dẫn thật tới thư mục này:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>local.claude-monitor</string>
  <key>ProgramArguments</key>
  <array>
    <string>/duong/dan/toi/node</string>
    <string>/duong/dan/toi/claude-monitor/mac/server.mjs</string>
    <string>--lan</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>/tmp/claude-monitor.log</string>
  <key>StandardErrorPath</key><string>/tmp/claude-monitor.log</string>
</dict>
</plist>
```

```
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/local.claude-monitor.plist   # bật
launchctl kickstart -k gui/$(id -u)/local.claude-monitor                             # chạy lại, ví dụ khi đổi mạng
launchctl bootout gui/$(id -u)/local.claude-monitor                                  # tắt hẳn
```

Tắt server đang chạy tay trước khi bật, kẻo hai server tranh một cổng. URL nằm trong `/tmp/claude-monitor.log`.

### Khi IP của Mac đổi

`--lan` lấy IP Wi-Fi lúc server khởi động. Đổi mạng hoặc router cấp IP mới thì phải chạy lại server và nhập URL mới trong Zepp. Tránh bằng cách cố định IP cho Mac trong router, hoặc dùng Tailscale (xem phần dưới), cách này còn dùng được khi Mac và điện thoại không chung mạng.

## 3. Cài app và nhập cấu hình

`npm install`, rồi `zeus preview` và quét QR như `terminal-face`. Trong app Zepp, mở cài đặt của Claude Monitor, nhập URL và token.

Mở app trên đồng hồ. Màn Kết nối cho biết điện thoại gọi Mac mất bao lâu, và cả vòng mất bao lâu.

| Đồng hồ báo | Nghĩa là |
|---|---|
| Chưa cấu hình | Thiếu URL hoặc token |
| Sai token | Tới được server, token không khớp (401) |
| Không tới được Mac | Server tắt, sai URL, khác Wi-Fi, hoặc điện thoại chặn http |
| Mac không trả lời | Hết giờ chờ: Mac ngủ, sai IP hoặc tường lửa |
| Server đã tắt | Tailscale trả lời nhưng server thì không (HTTP 502) |
| Phản hồi lạ | Có trả lời nhưng không đúng: sai URL hoặc cổng |
| Mất kết nối điện thoại | Đồng hồ không hỏi được app Zepp |

## Nếu chỉ thấy phiên mà không có usage

Mac gửi đủ nhưng app Zepp (đã gặp trên iPhone) vẫn chạy code điện thoại của lần cài đầu, kể cả sau khi gỡ và cài lại. Màn Kết nối có dòng `ĐT <phiên bản> nhận: …`; không có dòng đó là điện thoại đang chạy code cũ. Cách đã chữa được: đổi `appId` trong `app.json` sang số mới, gỡ app cũ, cài lại và nhập lại URL, token.

## Nếu http trong LAN bị chặn

Tài liệu Zepp không nói `http://` có dùng được không. Mở URL đó bằng trình duyệt trên điện thoại: nếu thấy `{"error":"unauthorized"}` mà đồng hồ vẫn báo "Không tới được Mac", thì nhiều khả năng app Zepp chặn http hoặc chưa có quyền Mạng cục bộ (iPhone).

Khi đó dùng Tailscale trên cả Mac và điện thoại, chạy server không có `--lan`:

```
node mac/server.mjs
tailscale serve 8787
```

Nhập URL `https://<máy>.<tailnet>.ts.net` mà lệnh in ra.

## An toàn

- `--lan` dùng http không mã hóa: ai trong cùng mạng cũng có thể đọc được token và tên project. Chỉ dùng ở mạng bạn tin tưởng.
- Không mở server ra internet công khai: không port forwarding, không `tailscale funnel`.
