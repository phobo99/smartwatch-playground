# Giao diện chung của các app

- `theme.mjs`: dải màu và bộ icon của các app đầu tiên.
- `make-assets.mjs [app]`: vẽ quầng sáng, vòng tròn, mặt trăng, icon; chép font Be Vietnam Pro (OFL).
  App mới tự mang màu và ảnh riêng trong `<app>/tools/assets.mjs`.
- `mockups.mjs <app> [thư mục]`: chạy code vẽ thật của app (`<app>/tools/samples.mjs`), tạo ảnh preview của widget và ảnh mọi màn hình, báo chữ nào tràn ô.

Màu chữ và nền nằm trong `COLOR` ở `utils/view.js` của từng app. Chỉ chạy trên macOS.

## Quy ước
- Nền đen, chữ trắng `0xffffff`, chữ phụ `0x9a9aa2`, thẻ `0x17171b` bo 20-26, rãnh `0x2a2a30`, đỏ `0xff5a5f`.
- Mỗi màn có `glow.png` ở trên cùng. Tiêu đề 24-25 đậm, chữ thường từ 17 trở lên.
- Font `fonts/Medium.ttf` và `fonts/Bold.ttf`; chữ Trung, Nhật, emoji dùng font hệ thống.
- Chữ số trong đồng hồ đếm: mỗi số một ô, vì font này có số rộng hẹp khác nhau.
- Widget vuốt ngang: chạm bất kỳ đâu (`tap_full`) là mở app; nút điều khiển đặt sau để nằm trên.
