# Vui

App nhỏ cho Amazfit Bip 6 (appId 27113): đếm ngược, chọn ngẫu nhiên, đố vui mỗi ngày. Chạy hoàn toàn trên đồng hồ, không cần điện thoại hay mạng.

## Màn hình

Mở app là menu 4 ô. Vuốt phải để quay lại.

- **Đếm ngược**: tối đa 8 mục, gần nhất ở trên, mục đã qua ở cuối.
  - Có sẵn Tết (tính theo âm lịch Việt Nam, kèm tên năm như "Tết Đinh Mùi"), Giáng sinh, Năm mới. Xoá được, thêm lại được.
  - Thêm ngày riêng: chọn tên (Chuyến đi, Sinh nhật, Kỷ niệm, Ra mắt sản phẩm, Thi, Nghỉ phép, Phỏng vấn, Đám cưới), chỉnh ngày/tháng/năm bằng nút - +, bật/tắt "Hằng năm" (Sinh nhật, Kỷ niệm, Đám cưới mặc định bật).
  - Chạm một dòng để xem chi tiết: số ngày và giờ:phút:giây chạy từng giây. Xoá phải chạm 2 lần.
- **Ăn gì?**: chọn món trưa từ 16 món Việt, không ra trùng món vừa chọn. "Danh sách" để bật/tắt từng món (luôn giữ ít nhất 1 món).
- **Ngẫu nhiên**: 4 màn, vuốt lên/xuống để đổi:
  Ai trả tiền? (2-8 người, đánh số), Tung đồng xu (đếm ngửa/sấp trong lần mở), Xúc xắc (1-3 viên, có tổng), Số ngẫu nhiên (từ 0 đến 9999).
- **Đố vui**: mỗi ngày một câu trắc nghiệm (lập trình, lịch sử, địa lý Việt Nam, tiếng Anh), 75 câu, không lặp lại cho đến khi hết bộ. Chỉ trả lời được 1 lần mỗi ngày. Đúng liên tiếp các ngày thì tăng chuỗi; sai hoặc bỏ một ngày thì chuỗi về 0.
- **Widget vuốt** (thêm trong danh sách widget của đồng hồ): mục đếm ngược gần nhất và trạng thái câu đố hôm nay. Chạm là mở app.

Kết quả chọn ngẫu nhiên có hiệu ứng đổi chữ ngắn rồi rung. Ở màn Ăn gì? và Ngẫu nhiên có thể **lắc tay** thay cho bấm nút (dòng "lắc tay" chỉ hiện khi đồng hồ có cảm biến gia tốc).

## Giới hạn

- Không có thông báo nhắc khi tới ngày; chỉ xem trong app hoặc widget.
- Độ nhạy khi lắc được chỉnh bằng phỏng đoán (hai cú lắc mạnh trong 0,7 giây), cần thử trên đồng hồ thật.
- Dữ liệu lưu trong đồng hồ (khoá `fun.v1`); gỡ app là mất.

## Phát triển

```
npm test                                         # logic, các trang, bố cục
node ../design/make-assets.mjs fun               # ảnh
node --no-warnings ../design/mockups.mjs fun <thư mục>   # preview widget và ảnh mọi màn hình
```

Câu hỏi nằm trong `utils/questions.js`: chỉ thêm vào cuối, không đổi thứ tự (vị trí là id đã lưu).
