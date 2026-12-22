# Lịch Âm cho Amazfit Bip 6

Lịch âm Việt Nam (UTC+7), tính ngay trên đồng hồ, không cần mạng hay điện thoại. Cần Zepp OS API 3.0 trở lên.

## Màn hình và thao tác

Vuốt dọc để đổi màn hình ở trang chính. Vuốt sang phải để quay lại.

| Màn hình | Nội dung |
|---|---|
| Hôm nay | Ngày dương, ngày âm, can chi năm/tháng/ngày, tiết khí, giờ hoàng đạo (giờ hiện tại màu vàng) |
| Việc hôm nay | Thẻ "Chuẩn bị" (việc của hôm nay hoặc ngày mai, đã xong mấy việc) và thẻ "Gọi về nhà" (ai đã quá hạn). Chạm thẻ để mở |
| Sắp tới | Đếm ngược tới mùng 1, rằm, Tết và 3 sự kiện gần nhất. Chạm để xem ngày, "Cả năm" để xem hết |
| Tiện ích | Lịch tháng, Đổi ngày, Sự kiện của tôi, Nhắc nhở |
| Lịch tháng | `<` `>` đổi tháng; cuộn xuống để đổi năm hoặc về hôm nay. Chạm một ngày để xem chi tiết |
| Chi tiết ngày | Ngày âm, can chi, tiết khí, giờ hoàng đạo, ngày lễ, còn bao nhiêu ngày, việc cần chuẩn bị (chạm để đánh dấu). "Thêm sự kiện" lấy sẵn ngày âm đó |
| Việc hôm nay | Danh sách việc của hôm nay và ngày mai, chạm để đánh dấu; người cần gọi với nút "Vừa gọi". "Sửa danh sách" ở cuối |
| Gọi về nhà | Mỗi người: đã bao lâu chưa gọi, màu vàng khi đến hạn, đỏ khi quá hạn. "Vừa gọi" ghi hôm nay; chạm lần nữa ("Hoàn tác") để bỏ. Chạm tên để sửa |
| Đổi ngày | Chạm nút trên cùng để đổi chiều dương/âm. Năm 1900 đến 2100, có tháng nhuận |
| Widget vuốt | Hôm nay và 3 dòng: việc còn lại, người cần gọi (nếu có), rồi các sự kiện gần nhất |

## Sự kiện của tôi

Tối đa 12 sự kiện âm lịch, lặp lại mỗi năm. Chọn loại (giỗ, sinh nhật...), người, ngày, tháng.

- Năm có tháng nhuận: tính theo tháng thường, không lặp lại ở tháng nhuận.
- Ngày 30 mà tháng chỉ có 29 ngày: tính vào ngày 29. Giao thừa cũng theo quy tắc này.

Đây là cách làm phổ biến; nếu gia đình bạn có lệ khác, hãy đặt ngày theo lệ đó.

## Việc cần chuẩn bị

Mùng 1 và rằm có sẵn: Mua hoa, Mua hoa quả, Thắp hương. Mỗi sự kiện của tôi có danh sách riêng, mặc định theo loại (giỗ: thêm Nấu cỗ, Mời họ hàng; sinh nhật: Mua quà, Mua bánh kem, Gọi điện chúc; việc nhà: trống).

Sửa ở Việc hôm nay > Sửa danh sách, hoặc nút "Việc chuẩn bị" khi sửa sự kiện. Đồng hồ không gõ chữ được nên chỉ bật/tắt từ 23 việc có sẵn, tối đa 8 việc một danh sách. Tắt hết là không có danh sách.

Mỗi lần mùng 1, rằm, giỗ... có dấu tích riêng: lần sau bắt đầu lại từ đầu. Chỉ đánh dấu được hôm nay và các ngày tới. Lời nhắc ghi kèm các việc chưa đánh dấu lúc nhắc.

## Gọi về nhà

Tối đa 6 người (Bố mẹ, Bố, Mẹ, Ông bà, Anh, Chị, Em, Vợ, Chồng, Con, Bạn...), mỗi người gọi 3, 7, 14 hoặc 30 ngày một lần. Khi thêm có thể chọn lần gọi cuối (hôm nay đến 30 ngày trước). App chỉ ghi nhớ, không gọi điện.

## Nhắc nhở

Mặc định tắt. Mỗi mục (mùng 1, rằm, ngày lễ, của tôi) chọn: tắt, tối hôm trước, sáng hôm đó, hoặc cả hai. Giờ tối 18 đến 22, giờ sáng 5 đến 9.

"Gọi nhà": tắt, lúc tối hoặc lúc sáng. Nhắc một lần vào ngày đến hạn (quá hạn thì nhắc ngay lần tới), chung lượt với các nhắc khác.

App đặt tối đa **20 lần nhắc gần nhất** và đặt lại mỗi ngày khi bạn mở app. Bật hết mọi mục thì 20 lần đủ khoảng 2 tháng; lần nhắc cuối sẽ nhắc bạn mở app. Đổi múi giờ hoặc giờ đồng hồ thì vào Nhắc nhở, chạm một mục để đặt lại.

Dữ liệu bản 3.0 giữ nguyên; bản 3.1 thêm `prep`, `ticks`, `calls` và đặt lại lịch nhắc ở lần mở app đầu tiên.

## Nguồn và giới hạn

- Thuật toán của Hồ Ngọc Đức. Test đối chiếu với Đài thiên văn Hồng Kông và xemlicham.com (xem `test/reference.mjs`).
- Ngày can chi đổi lúc 0 giờ, không đổi lúc 23 giờ.
- 24/11 là ngày nghỉ từ 2026, 27/7 từ 2027. App không tính nghỉ bù và ngày hoán đổi.
- Giờ hoàng đạo là nội dung dân gian, chỉ để tham khảo.

## Phát triển

```
npm test                       # test
npm run assets                 # vẽ lại icon, preview (macOS)
node ../design/mockups.mjs lunar-calendar DIR # thêm ảnh mọi màn hình vào DIR
npm run preview                # cài lên đồng hồ
```
