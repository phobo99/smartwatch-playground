# Uống nước

Theo dõi lượng nước uống mỗi ngày trên Amazfit Bip 6: một chạm thêm một cốc, mục tiêu, biểu đồ 7 ngày, chuỗi ngày, nhắc uống cả khi app đã đóng. Chạy hoàn toàn trên đồng hồ, không cần điện thoại.

## Màn hình và cử chỉ

Vuốt lên/xuống để đổi màn, vuốt phải để quay lại.

1. **Hôm nay**: vòng tiến độ, số ml so với mục tiêu, số cốc. `+1 cốc · 250 ml` thêm một cốc, `Hoàn tác` bỏ cốc mới nhất. Dòng dưới: còn bao nhiêu ml và giờ nhắc tới, hoặc chuỗi ngày khi đã đạt mục tiêu.
2. **Các cốc hôm nay**: dải 0h-24h đánh dấu từng cốc, danh sách giờ và lượng (mới nhất trước).
3. **7 ngày**: biểu đồ theo lít (xanh nhạt = đạt mục tiêu, vạch ngang = mục tiêu), chuỗi ngày, trung bình, số ngày đạt. Bấm một cột để xem ngày đó, rồi `Trước` / `Sau`.
4. **Cài đặt**: 4 ô.

Widget (vuốt từ mặt đồng hồ): vòng tiến độ và nút `+1 cốc` ghi ngay; chạm chỗ khác để mở app.

## Cài đặt

- **Mục tiêu**: 1000 đến 5000 ml, bước 250 (mặc định 2000). Đổi mục tiêu áp dụng cho hôm nay; ngày cũ giữ mục tiêu của ngày đó.
- **Cỡ cốc**: 150, 250, 350, 500 ml (mặc định 250).
- **Nhắc uống**: bật/tắt (mặc định tắt), mỗi 1 giờ, 1,5 giờ hoặc 2 giờ.
- **Giờ thức**: bắt đầu 5:00-12:00, kết thúc 16:00-24:00, bước 30 phút (mặc định 8:00-22:00).

## Nhắc uống

- Nhắc sau N phút kể từ cốc gần nhất (hoặc từ lúc đổi cài đặt nhắc), rồi cứ N phút một lần nếu vẫn chưa uống. Uống một cốc là tính lại từ đầu.
- Chỉ nhắc trong giờ thức. Buổi sáng, lần nhắc đầu là giờ bắt đầu + N. Đạt mục tiêu thì hôm đó không nhắc nữa.
- Đặt sẵn tối đa 10 chuông; mỗi lần chuông reo, app-service tự đặt thêm một chuông nên chuỗi chạy mãi khi app đóng.
- Lần đầu bật nhắc, đồng hồ hỏi quyền báo thức và thông báo. Từ chối thì màn hình báo đỏ và có nút `Cấp quyền`.

## Giới hạn

- Lưu chi tiết 60 ngày; chuỗi ngày vẫn đếm tiếp khi dài hơn 60 ngày.
- Tối đa 40 cốc mỗi ngày. Không sửa hay xoá cốc cũ, chỉ hoàn tác cốc mới nhất của hôm nay.
- Mốc 24:00 nghĩa là đến nửa đêm; lần nhắc muộn nhất là lần cuối trước 24:00.

## Lệnh

```sh
npm test
npm run preview                    # quét QR để cài
npm run assets                     # vẽ lại ảnh và preview widget (macOS)
node --no-warnings ../design/mockups.mjs water <dir>   # contact sheet mọi màn hình
```
