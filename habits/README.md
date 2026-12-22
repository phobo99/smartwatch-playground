# Thói quen

Theo dõi thói quen hằng ngày trên Amazfit Bip 6, không cần điện thoại. Bạn chọn tối đa 5 thói quen từ danh sách có sẵn (đồng hồ không gõ chữ được), mỗi ngày chạm một lần để đánh dấu. App có chuỗi ngày, bản đồ nhiệt 5 tuần, nhắc việc chưa xong và mục tiêu đọc sách cả năm.

## Danh sách có sẵn

- **Có / không**: Tập thể dục, Học tiếng Anh, Thiền, Đi bộ, Không mạng xã hội, Ngủ trước 23h, Dậy sớm, Viết nhật ký, Uống vitamin.
- **Đếm, có mục tiêu ngày**: Đọc sách (trang, mặc định 20, mỗi chạm +5), Uống nước (cốc, 8, +1), Chống đẩy (cái, 30, +10).

## Màn hình và cử chỉ

Vuốt lên/xuống để đổi màn, vuốt phải để quay lại.

1. **Hôm nay**: mỗi thói quen là một ô. Chạm là xong (chạm lại để bỏ), hoặc cộng thêm một nấc với loại đếm. Ô đã xong chuyển sang nền xanh. Khi chưa đủ 5 thói quen sẽ có ô `Thêm`.
2. **7 ngày qua**: mỗi thói quen một hàng, mỗi ngày một ô (xanh = xong, xanh tối = làm một phần). Chạm một hàng để xem chi tiết.
3. **Cài đặt**: Thói quen, Nhắc nhở, Sách năm nay.

**Chi tiết thói quen** (2 màn):
- Chuỗi hiện tại, chuỗi dài nhất, bản đồ nhiệt 5 tuần (tuần này ở hàng cuối, ô viền trắng là hôm nay), tỉ lệ tháng này.
- Ghi lại cho `Hôm nay` hoặc `Hôm qua` (quên đánh dấu vẫn sửa được); với loại đếm thì chỉnh số đã làm và mục tiêu mỗi ngày.

**Widget** (vuốt từ mặt đồng hồ): các ô của hôm nay, chạm một ô là đánh dấu luôn; chạm chỗ khác để mở app.

## Cài đặt

- **Thói quen**: chạm để thêm hoặc bỏ, tối đa 5. Bỏ đi vẫn giữ lịch sử, thêm lại là thấy.
- **Nhắc nhở**: bật/tắt, giờ và phút (bước 5 phút). Đến giờ, nếu còn thói quen chưa xong thì đồng hồ báo kèm danh sách; xong hết thì im lặng. Vẫn chạy khi app đã đóng. Lần bật đầu tiên đồng hồ hỏi quyền chuông và thông báo; nếu từ chối, nhắc nhở vẫn tắt và bật lại sẽ được hỏi lại. Có nút `Thử thông báo`.
- **Sách năm nay**: số cuốn đã xong so với mục tiêu năm, trang đã đọc (lấy từ thói quen Đọc sách), trung bình mỗi ngày, số trang cần đọc mỗi ngày để kịp, dự kiến cả năm. Bấm `Xong 1 cuốn` khi đọc xong một cuốn. Vuốt lên để đổi mục tiêu (số cuốn/năm, số trang mỗi cuốn).

## Quy tắc và giới hạn

- Chuỗi tính theo ngày đã xong liên tiếp. Hôm nay chưa xong thì chuỗi chưa mất. Loại đếm xong khi đạt mục tiêu của chính ngày đó; đổi mục tiêu chỉ áp dụng từ hôm nay.
- Lưu chi tiết 120 ngày. Ngày cũ hơn bị xoá nhưng chuỗi và kỷ lục vẫn được giữ.
- Chỉ sửa được hôm nay và hôm qua.
- Nhắc nhở đặt sẵn 14 chuông; mỗi lần báo tự đặt thêm một chuông, mở app thì đặt lại từ đầu. Nếu đồng hồ chỉ nhận ít chuông hơn thì chuỗi ngắn hơn nhưng vẫn tự nối; không đặt được chuông nào thì Cài đặt hiện `lỗi`.
- Số trang trong năm chỉ tính từ khi bắt đầu dùng app.

## Lệnh

```sh
npm test
npm run preview                                  # quét QR để cài
node ../design/make-assets.mjs habits            # vẽ lại ảnh (macOS)
node --no-warnings ../design/mockups.mjs habits <thư mục>   # ảnh mọi màn hình
```
