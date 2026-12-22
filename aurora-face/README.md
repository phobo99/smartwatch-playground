# Aurora (mặt đồng hồ Amazfit Bip 6)

Nền đen, quầng sáng màu, giờ lớn (giờ trắng, phút tô dải màu), thứ và ngày, ngày âm lịch kèm hình trăng đúng pha, vòng bước chân và hai ô thông số.

- **Đổi màu và thông số:** nhấn giữ mặt đồng hồ > chỉnh sửa. Chạm khung giờ để chọn màu (Cực quang, Tím, Hoàng hôn, Băng). Chạm từng ô bên phải để chọn: nhịp tim, bước chân, pin, calo, nhiệt độ, giấc ngủ, oxy máu, căng thẳng, quãng đường, PAI tuần, đứng dậy.
- **Chạm trăng / ngày âm:** mở Lịch Âm ở trang hôm nay (app 27102, cần cài trước).
- **Chạm vòng bước chân:** mở Dev Focus (app 27101, cần cài trước).
- **Chạm một ô thông số:** mở app hệ thống tương ứng.
- **Góc trên:** biểu tượng mất Bluetooth (đỏ), không làm phiền, báo thức; chỉ hiện khi đang bật.
- **Always On:** chỉ giờ và ngày, màu tối, khoảng 7% màn hình sáng.

Giới hạn: vòng bước chân tính theo mục tiêu bước của đồng hồ, 21 nấc. Ngày âm tính theo giờ Việt Nam, cập nhật lúc qua ngày và khi màn hình sáng lại.

Đổi màu hoặc bố cục: sửa `utils/layout.js`, rồi chạy (macOS) `npm run assets`, `npm test`, `npm run mockups -- <thư mục>` để xem ảnh mọi màn hình.
