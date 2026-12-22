# Từ vựng

Học từ tiếng Anh theo kiểu lặp lại ngắt quãng (hộp Leitner) trên Amazfit Bip 6. Chạy offline, chỉ trên đồng hồ.

328 thẻ tự viết, chia 4 bộ: **Công việc IT**, **Họp & email**, **Giao tiếp hằng ngày**, **Phrasal verbs** (mỗi bộ 82 thẻ).
Mỗi thẻ có từ, loại từ, gợi ý cách đọc (chữ in hoa là âm nhấn, chỉ có ở từ dễ đọc sai), nghĩa tiếng Việt, một câu ví dụ.

## Màn hình và cử chỉ

Vuốt lên/xuống để đổi màn, vuốt phải để quay lại.

1. **Học**: mặt trước là từ. Chạm thẻ hoặc `Xem nghĩa` để lật, rồi chọn `Chưa nhớ` hoặc `Nhớ · N ngày` (N là số ngày tới lần ôn sau).
   Ôn thẻ đến hạn trước, rồi tới thẻ mới. Học hết phần hôm nay thì hiện `Ôn thêm`: thẻ đã học lâu nhất chưa gặp lại.
2. **Thống kê**: đã học, thuộc (hộp 4 trở lên, tức đúng liền 4 lần), chuỗi ngày, lượt hôm nay và số thẻ còn lại, tỉ lệ đúng 7 ngày, biểu đồ 7 ngày (đỏ là phần trả lời sai).
3. **Bộ từ**: chạm một dòng để bật/tắt bộ đó.
4. **Cài đặt**: số thẻ mới mỗi ngày, mở trang nhắc hằng ngày.

Widget (vuốt từ mặt đồng hồ): "Từ của lúc này", tức thẻ kế tiếp trong hàng chờ. `Xem nghĩa`, `Nhớ`, `Chưa nhớ` chấm ngay trên widget; chạm chỗ khác để mở app.

## Cài đặt

- **Thẻ mới mỗi ngày**: 0 (chỉ ôn) đến 30, bước 5, mặc định 10.
- **Nhắc hằng ngày**: bật/tắt, giờ, phút (bước 15). Lần đầu bật sẽ hỏi quyền chuông và thông báo; từ chối thì app ghi "chưa có quyền", tắt rồi bật lại để hỏi lại. Đến giờ, đồng hồ báo số thẻ cần ôn và số thẻ mới, kể cả khi app đóng; hôm đó đã học xong thì không báo.

## Quy tắc

- Nhớ: thẻ lên một hộp, ôn lại sau 1, 3, 7, 14, 30, 60 ngày. Chưa nhớ: về hộp 0, học lại ngay hôm nay (chen sau một thẻ khác).
- Ôn thêm: Nhớ không đổi lịch; Chưa nhớ đưa thẻ về hàng ôn hôm nay.
- Tắt một bộ thì thẻ của bộ đó tạm dừng, tiến độ vẫn giữ.
- Chuỗi ngày: ngày có ít nhất một lượt trả lời. Hôm nay chưa học thì chuỗi chưa mất. Lưu chi tiết 30 ngày.
- Thẻ mới lấy lần lượt từ từng bộ đang bật.

## Dữ liệu và dung lượng

- Thẻ nằm trong `assets/.../decks/<bộ>.txt` (tổng 24 KB), chỉ đọc file của bộ có thẻ đang hiện, không nằm trong code.
  Mã của trang chính khoảng 25 KB, widget 18 KB, service 8 KB; cả gói cài khoảng 237 KB (nén), phần lớn là font và ảnh nút.
- Tiến độ lưu trong `state.v1` (vài KB). Thêm thẻ: chỉ thêm dòng vào cuối file và sửa `count` trong `utils/decks.js` (test sẽ kiểm tra).

## Lệnh

```sh
npm test
node ../design/make-assets.mjs vocab                  # vẽ lại ảnh (macOS)
node --no-warnings ../design/mockups.mjs vocab <dir>  # preview widget và ảnh mọi màn hình
```
