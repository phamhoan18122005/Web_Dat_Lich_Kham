# Pipeline hoạt động dự án MedCare

> Tài liệu mô tả luồng đang được triển khai trong mã nguồn React/Vite, Express và MySQL.

## 1. Sơ đồ tổng thể

```mermaid
flowchart LR
    U[Người dùng: Bệnh nhân / Bác sĩ / Nhân viên]
    UI[React UI<br/>App.tsx + các trang theo vai trò]
    CTX[ClinicContext<br/>trạng thái dùng chung + thao tác nghiệp vụ]
    API[services/api.ts<br/>fetch /api + Bearer JWT]
    VITE[Vite dev server<br/>proxy /api]
    EX[Express API<br/>middleware + routes]
    AUTH[JWT xác thực<br/>requireAuth + requireRole]
    SVC[clinicDataService<br/>đọc dữ liệu / map dữ liệu]
    DB[(MySQL<br/>tài khoản, lịch khám, lịch hẹn,<br/>danh mục, thông báo, đổi lịch)]
    U --> UI --> CTX --> API --> VITE --> EX
    EX --> AUTH
    AUTH --> SVC --> DB
    DB --> SVC --> EX --> API --> CTX --> UI
```

Lệnh `npm run dev` chạy Vite ở middleware mode bên trong Express, phục vụ frontend và API chung tại cổng 3000. Cấu hình Vite cũng có proxy `/api` đến `http://localhost:4000` khi chạy Vite độc lập. Production dùng Express để phục vụ thư mục `dist` cùng origin với API.

## 2. Pipeline khởi động và tải dữ liệu

```mermaid
flowchart TD
    A[Chạy npm run dev] --> B[Express khởi tạo schema mở rộng]
    B --> C[Kết nối MySQL qua connection pool]
    C --> D[React mount ClinicProvider]
    D --> E{Có JWT trong localStorage?}
    E -- Không --> F[Hiện AuthPage]
    E -- Có --> G[GET /auth/me xác minh phiên]
    G --> H[GET /clinic/bootstrap]
    H --> I[Lọc dữ liệu theo vai trò]
    I --> J[Cập nhật state ClinicContext]
    J --> K[AppRouter chọn trang theo role và route]
```

1. Server đọc cấu hình `.env`; pool MySQL dùng `DB_*`, token dùng `JWT_*`.
2. `ClinicProvider` khôi phục phiên từ JWT. Nếu hợp lệ, tải bootstrap; nếu không thì xóa phiên và yêu cầu đăng nhập.
3. Bootstrap trả về danh mục, bác sĩ, phòng, khung giờ, lịch hẹn, thông báo và yêu cầu đổi lịch. API giới hạn hồ sơ/lịch hẹn theo bệnh nhân hoặc bác sĩ; nhân viên xem dữ liệu vận hành tổng thể.
4. `AppRouter` dựa trên vai trò và route để hiển thị đúng khu vực.

## 3. Pipeline đăng nhập và phân quyền

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant UI as AuthPage
    participant API as Express /api/auth
    participant DB as MySQL
    User->>UI: Nhập tài khoản, mật khẩu
    UI->>API: POST /auth/login
    API->>DB: Tìm tài khoản và hồ sơ gắn với vai trò
    DB-->>API: Tài khoản / hồ sơ
    API->>API: Kiểm tra mật khẩu, ký JWT
    API-->>UI: token + user (role, profileId)
    UI->>UI: Lưu JWT vào localStorage
    UI->>API: GET /clinic/bootstrap (Bearer JWT)
    API->>API: requireAuth, kiểm tra vai trò nếu route yêu cầu
    API-->>UI: Dữ liệu theo phạm vi quyền
```

Đăng ký tạo tài khoản bệnh nhân và hồ sơ bệnh nhân trong một transaction. JWT được gửi trong header `Authorization: Bearer ...`; `requireAuth` xác minh token, còn `requireRole` chặn thao tác sai vai trò. Chuyển vai trò nhanh chỉ dành cho chế độ demo.

## 4. Các luồng nghiệp vụ chính

### Bệnh nhân đặt lịch

```mermaid
flowchart LR
    A[Chọn chuyên khoa / bác sĩ / ngày] --> B[Xem khung còn nhận]
    B --> C[Chọn khung + nhập thông tin]
    C --> D[POST /appointments]
    D --> E{JWT là PATIENT?}
    E -- Không --> X[Trả lỗi quyền]
    E -- Có --> F[Transaction: khóa khung, kiểm tra trạng thái và sức chứa]
    F --> G{Còn chỗ và khung hợp lệ?}
    G -- Không --> Y[Rollback + trả lỗi]
    G -- Có --> H[Tạo lịch hẹn + cập nhật dữ liệu]
    H --> I[Commit]
    I --> J[Trả lịch hẹn/khung mới]
    J --> K[Cập nhật ClinicContext + toast]
```

### Bệnh nhân quản lý lịch hẹn

Bệnh nhân xem lịch của mình, xem chi tiết, đổi lịch hoặc hủy lịch. Đổi/hủy gửi yêu cầu `PATCH /appointments/:id/...`; backend kiểm tra quyền sở hữu, trạng thái và khung giờ rồi cập nhật trong transaction. Check-in và hoàn tất khám là thao tác nhân viên/bác sĩ theo quyền route.

### Bác sĩ đề xuất đổi lịch khám

```mermaid
flowchart TD
    A[Bác sĩ xem lịch cá nhân] --> B[Chọn khung cần đổi + ngày giờ mới + lý do]
    B --> C[POST /doctor/reschedule-requests]
    C --> D[Backend xác minh bác sĩ sở hữu khung]
    D --> E[Tạo yêu cầu PENDING + giữ liên kết khung gốc]
    E --> F[Ghi lịch sử + thông báo]
    F --> G[Nhân viên tiếp nhận yêu cầu]
    G --> H[Liên hệ từng bệnh nhân bị ảnh hưởng, lưu ghi chú/quyết định]
    H --> I{Kết quả xử lý}
    I -- Bệnh nhân đồng ý --> J[Chuyển sang khung thay thế]
    I -- Bệnh nhân từ chối / xin hủy --> K[Áp dụng phương án đã chọn]
    I -- Không có bệnh nhân --> L[Nhân viên hoàn tất trực tiếp]
    J --> M[Cập nhật trạng thái + lịch sử + thông báo]
    K --> M
    L --> M
```

Nhân viên cũng có thể từ chối yêu cầu nếu chưa xử lý bệnh nhân; hệ thống mở lại khung gốc và ghi lý do/lịch sử.

### Nhân viên vận hành

Trang nhân viên cung cấp các pipeline: tiếp nhận/check-in và cập nhật trạng thái lịch hẹn; quản lý lịch bác sĩ; tạo/sửa/đóng/mở/xóa khung giờ và sinh khung tự động; quản lý chuyên khoa/phòng khám; xử lý yêu cầu đổi lịch; xem thống kê báo cáo. Mỗi thao tác đi qua API, kiểm tra JWT/vai trò, ghi MySQL và trả dữ liệu mới để giao diện đồng bộ.

## 5. Pipeline kỹ thuật của một thao tác ghi

```mermaid
flowchart LR
    A[Trang gọi hàm từ ClinicContext] --> B[api.ts tạo HTTP request]
    B --> C[Đính Bearer JWT + JSON]
    C --> D[Express route]
    D --> E[requireAuth / requireRole]
    E --> F[Validate dữ liệu + quy tắc lịch]
    F --> G[withTransaction nếu cần nhiều bước]
    G --> H[(MySQL)]
    H --> I[Query lại dữ liệu liên quan]
    I --> J[JSON {ok, data, error?}]
    J --> K[ClinicContext cập nhật state]
    K --> L[UI render lại + toast]
```

Lỗi nghiệp vụ trả mã HTTP phù hợp và `{ ok: false, error }`; lỗi được `errorHandler` chuẩn hóa. Các thay đổi nhiều bảng dùng `withTransaction` để commit khi thành công hoặc rollback khi phát sinh lỗi.

## 6. Các thành phần để tra cứu trong mã nguồn

| Thành phần                                       | Vị trí                                                            |
| ------------------------------------------------ | ----------------------------------------------------------------- |
| Khởi tạo React, phân tuyến theo vai trò          | `src/main.tsx`, `src/App.tsx`                                     |
| Trạng thái và điều phối thao tác frontend        | `src/context/ClinicContext.tsx`                                   |
| HTTP client và endpoint                          | `src/services/api.ts`                                             |
| Máy chủ, middleware, đăng ký API                 | `server/app.ts`, `server/index.ts`, `server/middleware/auth.ts`   |
| Route xác thực / bootstrap / lịch hẹn / đổi lịch | `server/routes/`                                                  |
| Truy vấn và ánh xạ dữ liệu phòng khám            | `server/services/clinicDataService.ts`, `server/utils/mappers.ts` |
| Quy tắc lịch và cấu trúc database                | `server/utils/scheduleRules.ts`, `server/sql/`                    |
| Trang theo vai trò                               | `src/pages/patient/`, `src/pages/doctor/`, `src/pages/staff/`     |

## 7. Chạy dự án

```bash
npm install
# Cấu hình DB_*, JWT_* trong .env và chuẩn bị MySQL theo README
npm run db:extend
npm run dev
```

`npm run dev` chạy frontend và API tích hợp ở `http://localhost:3000`. `npm run server:dev` chỉ khởi chạy API Express (mặc định cổng 4000), phù hợp khi frontend được chạy riêng. `npm run build` tạo frontend production; `npm run server:start` chạy Express và phục vụ `dist` nếu thư mục build tồn tại.
