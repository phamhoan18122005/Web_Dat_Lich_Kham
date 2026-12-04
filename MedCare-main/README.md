# MedCare - Hệ thống Quản lý Đặt lịch khám (React + Node.js Express + MySQL)

## Yêu cầu môi trường
- Node.js >= 20
- MySQL Server 8.0+ (CSDL `quanlydatlichkham_thuctheyeu`)

## Cài đặt & Khởi chạy

1. Cài đặt dependencies:
   ```bash
   npm install
   ```

2. Tạo file `.env` từ `.env.example` và điền thông tin kết nối MySQL của bạn:
   ```env
   PORT=4000
   CORS_ORIGIN=http://localhost:3000
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=quanlydatlichkham_thuctheyeu
   JWT_SECRET=your_secret_key
   ALLOW_DEMO_LOGIN=true
   ```

3. Đồng bộ CSDL MySQL:
   - Nếu bạn **đã import sẵn** dump `quanlydatlichkham_thuctheyeu`, chạy lệnh mở rộng schema (không làm thay đổi 8 bảng gốc & 2 view gốc):
     ```bash
     npm run db:extend
     ```
   - Nếu bạn muốn **khởi tạo mới từ đầu** từ `server/sql/schema.sql` + `extend_schema.sql`:
     ```bash
     npm run db:fresh
     ```

4. Chạy Backend Express và Frontend Vite:
   - Terminal 1 (Backend Express API tại `http://localhost:4000`):
     ```bash
     npm run server:dev
     ```
   - Terminal 2 (Frontend Vite tại `http://localhost:3000`, tự proxy `/api` sang `:4000`):
     ```bash
     npm run dev
     ```

## Tài khoản đăng nhập mẫu (Mật khẩu: `123456`)
- **Người đặt lịch (`PATIENT`)**: `nguoidung01`..`nguoidung20` (hoặc alias `leminhtuan92`)
- **Nhân viên (`STAFF`)**: `nhanvien01`..`nhanvien20` (hoặc alias `letan.linh`, `admin`)
- **Bác sĩ (`DOCTOR`)**: `bs01`..`bs20` (hoặc alias `bs.nguyenvanan`, `bs.lananh`)

## Kiểm tra
- Typecheck: `npm run lint`
- Unit & API tests: `npm run test:server`
- Build production: `npm run build`
