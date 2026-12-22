# Pet

Bông là một bé mèo-chim tròn sống trong Amazfit Bip 6. Tâm trạng và sức lực của Bông đi theo ngày thật của bạn: số bước so với mục tiêu, giấc ngủ đêm qua, số giờ có đứng dậy, nhịp tim nghỉ, và những lần bạn bấm "Cho ăn" (khi bạn ăn một bữa) hay "Chơi" (khi bạn nghỉ tay một chút). Bông luôn nói lý do ("Hôm nay mới đi 1.200 bước") và chỉ rủ rê nhẹ nhàng, không trách móc.

Chạy offline, chỉ trên đồng hồ, không cần điện thoại.

## Màn hình và thao tác
Trong app, vuốt lên/xuống (hoặc xoay núm) để đổi màn; vuốt sang phải để thoát.
1. **Bông**: hình Bông chuyển động, tâm trạng (Vui vẻ, Thong thả, Buồn ngủ, Hơi buồn, Phấn khích, Đang ngủ), một câu lý do, hai nút **Cho ăn** và **Chơi**. Từ 22h đến 6h Bông ngủ, không có nút.
2. **Hôm nay**: bước chân, giấc ngủ, giờ đứng dậy, số bữa ăn, số lần nghỉ chơi, nhịp tim nghỉ so với mọi khi.
3. **7 ngày**: mặt Bông và điểm của từng ngày, bước trung bình, giấc ngủ trung bình.
4. **Lớn lên**: cấp, XP, ba dáng lớn (Bé con cấp 1, Nhóc cấp 3, Lớn rồi cấp 6), số ngày bên nhau.

**Widget vuốt ngang**: Bông, tâm trạng và một câu. Chạm vào là mở app.

## Cách tính
- XP mỗi ngày (tối đa 110): bước tới mục tiêu 40, ngủ đủ 7 giờ 20, đứng đủ mục tiêu 20, mỗi bữa 5 (tối đa 3), mỗi lần chơi 5 (tối đa 3).
- Bữa ăn cách nhau ít nhất 90 phút (tối đa 4 bữa/ngày), lần chơi cách nhau 20 phút (tối đa 6) mới được tính.
- Cấp n bắt đầu từ 50·n·(n−1) XP: 100, 300, 600, 1000...
- Lưu 60 ngày; XP của ngày cũ hơn vẫn được giữ.

## Giới hạn
- Bông chỉ biết số liệu của ngày bạn mở app hoặc nhìn widget; ngày không mở sẽ trống trong biểu đồ.
- Cần quyền đọc bước, giấc ngủ, đứng dậy, nhịp tim (hỏi lúc cài). Thiếu quyền hoặc thiếu số liệu thì Bông vẫn chạy, ghi "chưa có".
- Giấc ngủ do đồng hồ cập nhật khoảng 30 phút một lần.
- Không có thông báo hay chạy nền.

## Phát triển
- `npm test`: kiểm thử logic, trang, widget và bố cục.
- `node ../design/make-assets.mjs pet` rồi `node --no-warnings ../design/mockups.mjs pet <thư mục>`: vẽ hình Bông (tools/assets.mjs) và ảnh các màn hình.
