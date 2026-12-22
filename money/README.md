# Chi tiêu

Ghi chi tiêu nhanh trên Amazfit Bip 6, ngân sách tháng và nhắc hoá đơn hằng tháng. Chạy hoàn toàn trên đồng hồ, không cần điện thoại. Tiền tính bằng VND.

## Ghi một khoản (3 chạm)

1. Chạm mục: Ăn uống, Cà phê, Đi lại, Mua sắm, Hoá đơn, Giải trí, Khác.
2. Chạm số tiền: các nút như `20k` `50k` `100k`... **cộng dồn** (50k + 20k = 70k). `-5k` / `+5k` chỉnh lẻ, bước tự lớn dần (5k, 10k, 100k, 500k). `Xoá` về 0.
3. `Lưu`. Vuốt phải để huỷ.

Ô `Hoàn tác` ở màn đầu xoá khoản vừa ghi (trong ngày).

## Màn hình

Vuốt lên/xuống để đổi màn, vuốt phải để quay lại.

1. **Ghi nhanh**: tổng hôm nay, tổng tháng, còn được tiêu hôm nay (nếu có ngân sách), 7 mục.
2. **Hôm nay**: 4 khoản mới nhất. `Chi tiết` mở danh sách cả ngày: chạm một khoản 2 lần để xoá, `Trước` / `Sau` xem ngày khác.
3. **Tuần này** (từ thứ Hai) theo mục, trung bình mỗi ngày.
4. **Tháng này** theo mục.
5. **Ngân sách**: còn lại, mỗi ngày còn được tiêu bao nhiêu, hôm nay còn bao nhiêu. `Đổi ngân sách`; lưu 0 để tắt.
6. **6 tháng**: cột tổng mỗi tháng. Chạm một cột để xem tháng đó theo mục, rồi `Trước` / `Sau`.
7. **Hoá đơn**: các hoá đơn sắp đến hạn. Chạm để sửa.

Widget (vuốt từ mặt đồng hồ): tổng hôm nay và tháng, hoá đơn gần nhất. Chạm một mục là ghi ngay; chạm chỗ khác mở app.

## Hoá đơn

- Tối đa 8, chọn từ: Điện, Nước, Internet, Điện thoại, Thẻ tín dụng, Tiền nhà, Bảo hiểm, Học phí.
- Mỗi hoá đơn có ngày hạn (1–31; 31 là ngày cuối của tháng ngắn) và số tiền (không bắt buộc).
- Nhắc lúc 9:00, trước 3 ngày và đúng ngày hạn, cả khi app đóng. Lần nhắc tự đặt lần sau, tối đa 16 chuông cùng lúc.
- `Đã trả` (trong app hoặc nút trên thông báo khi chỉ có một hoá đơn) đánh dấu tháng này; nếu có số tiền thì ghi luôn một khoản Hoá đơn. `Bỏ đánh dấu đã trả` xoá khoản đó.
- Chỉ tính tháng hiện tại: hoá đơn tháng trước chưa trả không còn hiện khi sang tháng mới.
- Lần đầu thêm hoá đơn, đồng hồ hỏi quyền chuông và thông báo. Nếu từ chối, màn Hoá đơn hiện chữ đỏ và nút `Cho phép`.

## Giới hạn

- Giữ dữ liệu 13 tháng (tháng này và 12 tháng trước), cũ hơn tự xoá.
- Một khoản tối đa 100.000.000đ. Hoàn tác chỉ một bước.
- Không đồng bộ với điện thoại.

## Lệnh

```sh
npm test
npm run preview                                    # quét QR để cài
node ../design/make-assets.mjs money               # vẽ lại ảnh (macOS)
node --no-warnings ../design/mockups.mjs money <dir>   # ảnh mọi màn hình
```
