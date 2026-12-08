# Hướng dẫn cập nhật

## 1. Cập nhật database (bắt buộc, chỉ 1 lần)
Bản này thêm cột mới cho hóa đơn (trạng thái hủy, giá vốn, nhiều đơn thuốc). Dữ liệu cũ được giữ nguyên.

```bash
pnpm install
pnpm db:migrate        # cần DATABASE_URL trong .env.local hoặc biến môi trường
```
Nếu không chạy được lệnh trên, mở file `scripts/migrate.sql` và dán toàn bộ nội dung vào ô SQL của
nhà cung cấp database (Neon, Supabase...) rồi chạy. File này an toàn khi chạy nhiều lần.

## 2. Cấu hình đăng nhập (bắt buộc)
Thêm 3 biến môi trường (xem `.env.example`). Nếu thiếu, sẽ không ai đăng nhập được:

| Biến | Ý nghĩa |
|---|---|
| `AUTH_USERNAME` | Tên đăng nhập |
| `AUTH_PASSWORD` | Mật khẩu |
| `AUTH_SECRET` | Chuỗi bí mật từ 16 ký tự, tạo bằng `openssl rand -base64 32` |

Trên Vercel: Project → Settings → Environment Variables, thêm 3 biến rồi Redeploy.
Đổi mật khẩu hoặc `AUTH_SECRET` sẽ đăng xuất tất cả thiết bị. Phiên đăng nhập kéo dài 7 ngày.

## 3. Chức năng mới
- **Đăng nhập / đăng xuất**: toàn bộ trang và mọi thao tác dữ liệu đều yêu cầu đăng nhập.
- **Tab Khách hàng**: tìm theo tên hoặc số điện thoại (không phân biệt dấu), xem tổng mua, công nợ và lịch sử từng khách.
- **Tab Báo cáo**: doanh thu, giá vốn, lợi nhuận, thực thu, công nợ theo ngày/tháng; chọn nhanh Hôm nay, 7 ngày, Tháng này, Tháng trước, Năm nay hoặc chọn ngày bất kỳ; xem dược liệu bán chạy.
- **Sửa hóa đơn**: nút bút chì ở lịch sử hóa đơn. Kho tự cộng/trừ phần chênh lệch.
- **Hủy hóa đơn**: nút cấm ở lịch sử hóa đơn. Dược liệu hoàn lại kho, hóa đơn giữ lại (gạch ngang, nhãn "Đã hủy") và không tính vào doanh thu, công nợ.
- **Đơn vị gam (g)**: mọi ô nhập số lượng (kho, nhập/xuất kho, đơn thuốc, hóa đơn) có ô chọn kg / g. Dữ liệu vẫn lưu theo kg; số dưới 1 kg hiển thị bằng g (VD 0,25 kg → 250 g).
- **Nhiều đơn thuốc trong 1 hóa đơn**: bấm "Thêm đơn thuốc khác cho khách này". Mỗi đơn có tên và số thang riêng; kho kiểm tra tổng lượng của cả hóa đơn.

## 4. Lưu ý
- **Lợi nhuận** = tổng tiền hóa đơn (sau giảm giá) − giá vốn. Giá vốn lấy theo giá nhập tại thời điểm bán. Hóa đơn cũ dùng giá nhập hiện tại ở thời điểm chạy `db:migrate`.
- Đơn vị nhỏ nhất là **1 g** (kho lưu chính xác đến 0,001 kg).
- Tab Khách hàng hiển thị tối đa 500 hóa đơn gần nhất trong cửa sổ xem chi tiết (số tổng mua và công nợ vẫn tính trên toàn bộ).
