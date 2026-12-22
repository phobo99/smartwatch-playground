# Dev Focus

Pomodoro cho Amazfit Bip 6: hẹn giờ, nhãn việc, thống kê, báo hết giờ cả khi app đã đóng, bài tập 2 phút mỗi lần nghỉ, nhắc mắt 20-20-20.

## Màn hình và cử chỉ

Vuốt lên/xuống để đổi màn, vuốt phải để quay lại.

1. **Hẹn giờ**: vòng tiến độ, pha hiện tại, giờ kết thúc, vị trí trong chu kỳ (ví dụ 2/4), số phiên hôm nay so với mục tiêu.
   - Đang chạy: `Dừng`, `+5 phút`, `Bỏ qua`. Đang dừng: `Tiếp`, `Huỷ`, `Bỏ qua`.
   - Bấm `# Code` để đổi nhãn: Code, Review, Họp, Học, Khác.
   - Trong giờ nghỉ nút này thành bài tập của lần nghỉ đó (ví dụ `Tập cổ`), tập xong thành `Đã tập`.
2. **Hôm nay**: số phiên, phút tập trung, tiến độ mục tiêu, chia theo nhãn, số bài tập hôm nay và tuần này (từ thứ Hai).
3. **7 ngày**: biểu đồ (cam = đạt mục tiêu), tổng 30 ngày, chuỗi ngày hiện tại và dài nhất. Bấm một cột để xem chi tiết ngày, rồi `Trước` / `Sau`.
4. **Cài đặt**.

**Bài tập** (mở từ nút trong giờ nghỉ): vòng đếm ngược từng bước 20-40 giây với lời hướng dẫn ngắn, đồng hồ rung nhẹ khi sang bước mới. `Tiếp` sang bước sau, `Bỏ qua` thoát không tính. Đi hết các bước là tính 1 bài (mỗi lần nghỉ tính 1 lần). Màn hình sáng suốt bài tập.

Có 6 bài, mỗi bài khoảng 2 phút, lần lượt theo vùng: cổ, vai, cổ tay, lưng trên, mắt, đứng và đi lại. Đây là các động tác giãn cơ thông thường, làm nhẹ nhàng, thấy đau thì dừng; không thay lời khuyên của bác sĩ.

Widget (vuốt từ mặt đồng hồ): hẹn giờ với đủ nút, số phiên hôm nay, chạm phần trên các nút để mở app. Trong giờ nghỉ widget ghi bài tập, chạm là mở thẳng bài tập.

## Cài đặt

- **Thời lượng**: 25/5/15, 50/10/20, 90/20/30 (làm / nghỉ / nghỉ dài). Vuốt lên để tự chỉnh từng số và số phiên trước khi nghỉ dài.
- **Mục tiêu**: 1 đến 20 phiên mỗi ngày.
- **Tự chạy**: tự bắt đầu nghỉ (mặc định bật), tự làm tiếp (mặc định tắt).
- **Rung**: 6 kiểu, có nút thử.
- **Bài tập**: bật/tắt (mặc định bật) và chọn vùng, ít nhất 1 vùng. Thông báo hết giờ làm ghi luôn bài tập sắp tới.
- **20-20-20**: mặc định tắt. Bật thì trong lúc đang làm việc, cứ 20 phút làm việc (không tính lúc dừng) có thông báo rung nhẹ "Nhìn xa 6 m trong 20 giây", cả khi app đóng. Không nhắc trong phút cuối của phiên vì đã có thông báo hết giờ. Có nút thử.

Đổi thời lượng không ảnh hưởng pha đang chạy, chỉ áp dụng từ pha sau.

## Quy tắc

- Phiên tính cho ngày nó kết thúc. Phiên bị bỏ qua hoặc huỷ không tính. `+5 phút` được cộng vào phút tập trung.
- Chuỗi ngày: ngày có ít nhất 1 phiên. Hôm nay chưa có phiên thì chuỗi chưa mất.
- Lưu chi tiết 60 ngày.
- Khi app đóng, chuỗi tự chạy đặt sẵn tối đa **12 chuông** (12 pha, khoảng 6 giờ với 50/10) rồi dừng chờ bạn. Mở app, mở widget hoặc bấm nút hẹn giờ là tính lại từ đầu.
- Nhắc 20-20-20 chỉ dùng thêm đúng 1 chuông: mỗi lần nhắc tự đặt lần sau. Nếu đồng hồ hết chỗ, chuỗi tự chạy bớt 1 pha cuối để nhường chỗ; chuông hết giờ luôn được ưu tiên.
- Lịch sử bài tập lưu 14 ngày.
- Dữ liệu của bản 1, 2 và 3.0 được giữ; các phiên cũ mang nhãn Khác. Lần nghỉ đang chạy từ bản 3.0 không có bài tập.

## Lệnh

```sh
npm test
npm run preview                    # quét QR để cài
npm run assets                     # vẽ lại ảnh (macOS)
node ../design/mockups.mjs dev-focus <dir>   # thêm contact-sheet.png của mọi màn hình
```
