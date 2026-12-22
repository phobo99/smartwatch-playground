# PR Radar (Amazfit Bip 6)

Xem PR đang chờ bạn review, PR của bạn, và PR người khác hoặc bot (ví dụ dependabot) mở ở repo của bạn.
Đồng hồ hỏi app Zepp trên điện thoại, điện thoại gọi GitHub qua HTTPS. App không chạy nền.

## Màn hình và thao tác

Vuốt **lên / xuống** để đổi màn hình. Vuốt sang phải là quay lại (của hệ thống).

| Màn hình | Nội dung | Bấm |
|---|---|---|
| Tổng quan | Số PR, biểu đồ CI, PR chờ lâu nhất, giờ cập nhật | Số: mở danh sách. PR: mở chi tiết |
| Chờ bạn review / PR của tôi / PR khác ở repo tôi | 3 PR đầu | PR: chi tiết. "xem chi tiết": cả danh sách |
| Kết nối | Lỗi, tài khoản, thời gian phản hồi, số lượt GitHub còn lại | "làm mới", "cài đặt" |

- **Chi tiết PR**: tác giả, thời gian, nháp, review, CI, xung đột, dòng code, số file, bình luận, nhãn, nhánh,
  và mã QR để mở PR trên điện thoại. Số liệu được lưu lại, có ghi đã cũ bao lâu. Tự hỏi lại sau 5 phút.
- **Màn hình vuốt (widget)**: số PR, CI lỗi, PR chờ lâu nhất, giờ cập nhật. Chỉ hiện dữ liệu app đã lưu.

## Cài đặt trên đồng hồ

| Mục | Mặc định |
|---|---|
| Sắp xếp: mới cập nhật, cũ nhất, mới nhất | mới cập nhật |
| Tô vàng PR không ai sửa từ 3, 7, 14 hoặc 30 ngày | 7 ngày |
| Danh sách nào được hiện (ít nhất một) | cả ba |
| Ẩn PR nháp | tắt |
| Rung khi lần làm mới thấy yêu cầu review mới, hoặc CI chuyển sang lỗi | bật |
| Tự làm mới mỗi phút (giữ màn hình sáng, tốn pin) | tắt |

Lần tải đầu tiên khi mở app không rung.

## Cài đặt app

```
npm install
npm test
zeus build
zeus preview   # quét QR bằng app Zepp
```

## Tạo token GitHub

1. Repo công ty: hỏi quy định của công ty trước. Tổ chức có thể chặn hoặc phải duyệt token.
2. Mở GitHub > Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token.
3. Expiration: chọn ngắn, ví dụ 30 ngày.
4. Resource owner: chọn tài khoản chứa repo. Một token chỉ đọc được repo riêng tư của **một** owner.
5. Repository access: chỉ chọn các repo cần xem.
6. Repository permissions, chỉ đặt **Read-only**:
   - Pull requests
   - Commit statuses (để xem trạng thái CI)
   - Metadata (GitHub tự thêm)
7. Mở app Zepp > PR Radar > cài đặt, dán token. Xóa token khỏi clipboard sau khi dán.
8. Nếu muốn, điền bộ lọc: `my-org, someone/repo` (tối đa 6 mục).

Không tính năng nào cần thêm quyền. Nếu GitHub từ chối một mục, mục đó hiện "không có quyền" hoặc "CI ?",
phần còn lại vẫn chạy. App không xem được tên từng check, vì token fine-grained không đọc được Checks API.

## An toàn

- Token nằm trong `settingsStorage` trên điện thoại. Tài liệu Zepp **không nói** nơi này có mã hóa hay không,
  nên hãy dùng token chỉ đọc, ít repo và hạn ngắn.
- Token chỉ gửi tới `api.github.com`. App không ghi log token, không hiện lại token và không gửi token sang đồng hồ.
- Đồng hồ lưu tên tài khoản, danh sách PR gần nhất và chi tiết của 20 PR đã mở.
- Mất điện thoại hoặc nghi lộ token: thu hồi token trên GitHub ngay.

## Giới hạn

- Mỗi danh sách tải tối đa 15 PR. Số đếm là tổng số thật; biểu đồ CI chỉ tính PR đã tải.
- "Chờ lâu nhất" tính từ ngày mở PR, không phải ngày bạn được yêu cầu review.
- Danh sách review gồm cả yêu cầu gửi cho team của bạn. PR ở repo mà token không đọc được sẽ không hiện.
