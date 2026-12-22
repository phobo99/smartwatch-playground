# Mac Link

App cho Amazfit Bip 6 nối với Mac qua điện thoại: xem lệnh nào vừa chạy xong, cuộc họp tiếp theo trong Lịch, điều khiển vài việc trên Mac, xem và đánh dấu danh sách, ghi chú nhanh.

```
Mac (node mac/server.mjs, cổng 8788) <- điện thoại (app Zepp) <- đồng hồ
```

Đồng hồ không nói chuyện trực tiếp với Mac. App chỉ hỏi Mac khi đang mở (mặc định 15 giây một lần); đóng app là thôi hỏi và thôi rung.

## Màn hình

Vuốt dọc để đổi màn, chấm bên phải cho biết đang ở màn nào. Vuốt phải để quay lại.

| Màn | Có gì |
|---|---|
| Việc chạy xong | 4 lệnh mới nhất: ✓ xong hoặc ✗ lỗi (mã thoát), thời gian chạy, giờ xong |
| Lịch hôm nay | Cuộc họp kế tiếp: tên, giờ, số phút còn lại (đang họp thì là phút còn lại của cuộc họp), và 3 cuộc sau đó |
| Điều khiển Mac | Khoá màn hình, tắt màn hình, tắt/bật tiếng, phát/dừng, nhỏ hơn, to hơn. Khoá và tắt màn hình phải bấm xác nhận |
| Danh sách | Tối đa 4 danh sách; bấm để mở, bấm từng dòng để đánh dấu hoặc bỏ đánh dấu |
| Ghi nhanh | 4 câu có sẵn: Gọi lại, Xem lại PR, Mua đồ, Ý tưởng. Bấm là ghi vào `notes.md` trên Mac kèm giờ |
| Kết nối | Trạng thái, lần cuối tốt, số lỗi liên tiếp, nút **Làm mới** và **Cài đặt** |

**Widget** (vuốt ngang từ mặt đồng hồ): đếm ngược tới cuộc họp kế tiếp, lệnh xong gần nhất, âm lượng, và số liệu cũ bao lâu. Widget không tự hỏi Mac được; nó dùng số app lưu lần cuối, chỉ phần đếm ngược chạy theo đồng hồ. Chạm để mở app.

**Cài đặt** trên đồng hồ: hỏi Mac mỗi 10/15/30/60 giây; rung khi việc chạy xong: mọi việc, chỉ khi lỗi, hoặc tắt. Lần mở app đầu tiên không rung cho các việc cũ.

## 1. Chạy server trên Mac

Cần Node 24.

```
node mac/server.mjs          # chỉ máy này (127.0.0.1)
node mac/server.mjs --lan    # mở cho mạng LAN, in ra URL để dùng
```

Lần đầu server in token; sau đó token nằm trong `~/.mac-link/token` (quyền 0600). Đổi token: xoá file đó rồi chạy lại. Đổi cổng: `--port=9000`. Ctrl+C để dừng. Server không tự chạy khi khởi động máy; muốn vậy thì tự thêm vào công cụ bạn thích.

Thư mục dữ liệu là `~/.mac-link` (đặt `MAC_LINK_DIR` để dùng chỗ khác):

| File | Là gì |
|---|---|
| `token` | Do server tạo |
| `jobs.jsonl` | Các lệnh đã chạy xong (giữ khoảng 50 dòng gần nhất) |
| `lists/<tên>.json` | Các danh sách |
| `notes.md` | Ghi chú từ đồng hồ |
| `ntfy` | Không có sẵn. Chỉ khi bạn tự tạo (xem dưới) |

## 2. Cài app và nhập cấu hình

`npm ci`, rồi `zeus preview` và quét QR như các app khác. Trong app Zepp, mở cài đặt của Mac Link, nhập URL (dòng `URL` server in ra) và token.

## Việc chạy xong

```
node mac/notify.mjs -- npm test
node mac/notify.mjs --name=build -- zsh -c 'npm run build && npm test'
```

Lệnh chạy bình thường trong Terminal; xong thì ghi lại tên, thời gian, mã thoát, và `notify.mjs` thoát với đúng mã của lệnh. Tên mặc định chỉ là 2 từ đầu (`npm test`) để tham số như token không bị gửi đi; muốn tên khác thì dùng `--name=`. Lệnh chạy không qua shell, nên alias, hàm shell, `&&` hay `|` cần bọc trong `zsh -c '...'`.

Hàm gọn cho `~/.zshrc` (sửa đường dẫn cho đúng):

```zsh
xong() { node /path/to/smartwatch-playground/mac-link/mac/notify.mjs -- "$@"; }
# dùng: xong cargo build
```

### Đẩy thông báo qua ntfy (tuỳ chọn, mặc định tắt)

[ntfy](https://ntfy.sh) là **dịch vụ bên ngoài**: tin nhắn đi qua server của họ (hoặc server ntfy bạn tự dựng) tới app ntfy trên điện thoại, kể cả khi app đồng hồ đang đóng. Ai biết tên topic đều đọc được tin, nên đặt tên khó đoán.

Bật: tự tạo file chứa đúng một URL topic:

```
echo 'https://ntfy.sh/ten-topic-kho-doan' > ~/.mac-link/ntfy
```

Chỉ gửi một dòng: `Xong: <tên> (<thời gian>)` hoặc `Lỗi: <tên> (<thời gian>)`. Không gửi gì khác. Xoá file là tắt. ntfy lỗi hay không tới được thì lệnh vẫn xong như thường.

## Lịch

Đọc lịch của macOS qua EventKit (`mac/calendar.jxa.js`), chỉ đọc. Chỉ lấy tên, giờ bắt đầu và kết thúc của các cuộc họp có giờ còn lại hôm nay; không lấy người tham dự, ghi chú, địa điểm hay link. Đọc lại tối đa mỗi phút.

Lần đầu macOS sẽ hỏi quyền Lịch cho app đang chạy server (Terminal, iTerm...). Cách dễ nhất: chạy một lần trong Terminal rồi bấm **Cho phép**:

```
node mac/calendar.mjs
```

Đồng hồ báo **Chưa có quyền Lịch** thì vào Cài đặt hệ thống › Quyền riêng tư & Bảo mật › Lịch, bật **Toàn quyền** cho Terminal, rồi chạy lại server.

## Điều khiển Mac

Chỉ có đúng 7 việc trong `mac/control.mjs`; mỗi việc là lệnh cố định, không qua shell, không lấy chữ nào từ yêu cầu. Lệnh lạ bị từ chối ở cả điện thoại lẫn Mac.

| Nút | Cách làm | Cần quyền |
|---|---|---|
| Khoá màn hình | Khoá của macOS; nếu không được thì phím Ctrl+Cmd+Q | Có thể cần Trợ năng |
| Tắt màn hình | `pmset displaysleepnow` | Không |
| Tắt / bật tiếng, nhỏ hơn, to hơn | `set volume` của AppleScript | Không |
| Phát / dừng | Giả lập phím Play/Pause (mọi trình phát, kể cả YouTube) | Trợ năng |

Đồng hồ báo **Mac chưa cho phép** thì vào Cài đặt hệ thống › Quyền riêng tư & Bảo mật › Trợ năng, bật cho Terminal (app chạy server).

## Danh sách và ghi chú

```
node mac/list.mjs add đi-chợ Sữa tươi
node mac/list.mjs remove đi-chợ 2          # theo số thứ tự, hoặc theo chữ
node mac/list.mjs clear đi-chợ --done      # bỏ các dòng đã đánh dấu; không có --done là xoá hết
node mac/list.mjs show [đi-chợ]
```

Hoặc tự viết file `~/.mac-link/lists/đi-chợ.json`: `["Sữa", "Trứng"]` hoặc `[{"text": "Sữa", "done": true}]`. Tên danh sách chỉ gồm chữ, số, `-` và `_` (tối đa 24); trên đồng hồ `đi-chợ` hiện là "Đi chợ". Tối đa 4 danh sách, mỗi danh sách 40 dòng, mỗi dòng 60 ký tự.

Ghi nhanh thêm một dòng vào `~/.mac-link/notes.md`, ví dụ `- 2026-12-22 14:05 Gọi lại`.

## Lỗi trên đồng hồ

| Đồng hồ báo | Nghĩa là |
|---|---|
| Chưa cấu hình | Thiếu URL hoặc token |
| Sai token | Tới được server, token không khớp |
| Không tới được Mac | Server tắt, sai URL, khác Wi-Fi, hoặc điện thoại chặn http |
| Mac không trả lời | Hết giờ chờ: Mac ngủ, sai IP hoặc tường lửa |
| Phản hồi lạ | Có trả lời nhưng không phải server này |
| Mất kết nối điện thoại | Đồng hồ không hỏi được app Zepp |

Khi lỗi, các màn vẫn hiện số cũ kèm giờ lấy.

## Giới hạn

- Chỉ cập nhật và rung khi app đang mở; muốn biết khi app đóng thì dùng ntfy.
- http trong LAN không mã hoá: ai cùng mạng có thể bắt được token. Chỉ dùng ở mạng tin tưởng, hoặc qua Tailscale (https).
- Lịch chỉ có cuộc họp có giờ của hôm nay; sự kiện cả ngày bị bỏ qua.
- Đánh dấu danh sách khớp theo chữ: hai dòng giống hệt nhau thì dòng đầu được đánh dấu trước.

## Kiểm thử

`npm test`. Test dùng thư mục tạm, server ntfy giả, lịch giả và lệnh điều khiển giả; không đụng `~/.mac-link`, Lịch hay âm lượng thật.
