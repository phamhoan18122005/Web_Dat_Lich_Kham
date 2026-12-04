/**
 * GHI CHÚ TÍCH HỢP BACKEND & MYSQL (GIAI ĐOẠN 2)
 * -------------------------------------------------------------------------
 * Trong Giai đoạn 1 (Frontend Demo), cấu trúc CSDL và API Contract hiện tại được
 * giữ nguyên tính tương thích ngược. Khi tích hợp Backend + MySQL ở Giai đoạn 2,
 * cần bổ sung các trường dữ liệu và API sau:
 *
 * 1. BẢNG `users` / PHÂN QUYỀN:
 *    - Bổ sung giá trị enum `DOCTOR` vào cột `role` (`'PATIENT' | 'STAFF' | 'DOCTOR'`).
 *    - Bổ sung cột `doctor_id` (FK -> `doctors.id`, nullable) để ánh xạ tài khoản bác sĩ với hồ sơ bác sĩ.
 *
 * 2. BẢNG `time_slots` (KHUNG KHÁM 30 PHÚT, CAPACITY 3, BUFFER 15P):
 *    - `duration_minutes` TINYINT NOT NULL DEFAULT 30 (CHECK = 30)
 *    - `max_capacity` TINYINT NOT NULL DEFAULT 3 (CHECK BETWEEN 1 AND 3)
 *    - `buffer_minutes` TINYINT NOT NULL DEFAULT 15 (ENUM/CHECK IN (10, 15, 30))
 *    - `pending_reschedule_request_id` VARCHAR(64) NULL (tạm khóa nhận đặt mới khi có yêu cầu đổi lịch PENDING)
 *
 * 3. BẢNG MỚI `doctor_reschedule_requests`:
 *    - `id`, `code`, `doctor_id` (FK), `source_slot_id` (FK -> time_slots.id)
 *    - `proposed_date`, `proposed_start_time`, `proposed_end_time`, `reason`
 *    - `status` ENUM('PENDING', 'COMPLETED', 'REJECTED') NOT NULL DEFAULT 'PENDING'
 *    - `rejection_reason` TEXT NULL
 *    - `created_at`, `updated_at`
 *
 * 4. BẢNG MỚI `reschedule_affected_patients`:
 *    - `id`, `request_id` (FK -> doctor_reschedule_requests.id), `appointment_id` (FK -> appointments.id)
 *    - `contact_status` ENUM('NOT_CONTACTED', 'AGREED_MOVE', 'DECLINED_OTHER_SLOT', 'CANCEL_REQUESTED')
 *    - `contact_note` TEXT NULL, `resolved_slot_id` VARCHAR(64) NULL
 *    - `updated_at`, `updated_by_staff_id`
 *
 * 5. BẢNG MỚI `reschedule_request_histories`:
 *    - `id`, `request_id` (FK), `actor_role`, `actor_name`, `action`, `detail`, `created_at`
 *
 * 6. CÁC API ENDPOINT CẦN BỔ SUNG:
 *    - POST   /api/doctor/reschedule-requests                  (Bác sĩ gửi đề xuất đổi lịch)
 *    - GET    /api/doctor/reschedule-requests                  (Bác sĩ xem yêu cầu của chính mình)
 *    - GET    /api/staff/reschedule-requests                   (Nhân viên xem yêu cầu + DS BN & SĐT bị ảnh hưởng)
 *    - PATCH  /api/staff/reschedule-requests/:id/patients/:aid (Ghi nhận liên hệ & chuyển/hủy từng BN trong transaction)
 *    - POST   /api/staff/reschedule-requests/:id/reject        (Nhân viên từ chối yêu cầu kèm lý do)
 *    - POST   /api/staff/slots/auto-generate/preview           (Xem trước danh sách khung 30p + buffer)
 *    - POST   /api/staff/slots/auto-generate                   (Phát sinh hàng loạt khung 30p trong transaction)
 */

export interface BackendIntegrationNoteItem {
  category: 'DB_SCHEMA' | 'API_ENDPOINT';
  name: string;
  detail: string;
}

export const BACKEND_PHASE2_NOTES: BackendIntegrationNoteItem[] = [
  {
    category: 'DB_SCHEMA',
    name: 'users.role & users.doctor_id',
    detail: 'Thêm vai trò DOCTOR và khóa ngoại doctor_id trỏ tới bảng doctors.',
  },
  {
    category: 'DB_SCHEMA',
    name: 'time_slots (buffer_minutes, pending_reschedule_request_id)',
    detail: 'Lưu thời lượng cố định 30 phút, sức chứa tối đa 3, thời gian đệm 10/15/30 phút và cờ tạm ngừng nhận đặt mới.',
  },
  {
    category: 'DB_SCHEMA',
    name: 'doctor_reschedule_requests & reschedule_affected_patients & reschedule_request_histories',
    detail: 'Lưu yêu cầu đổi lịch của bác sĩ, kết quả liên hệ từng bệnh nhân bị ảnh hưởng và lịch sử xử lý.',
  },
  {
    category: 'API_ENDPOINT',
    name: 'POST /api/doctor/reschedule-requests',
    detail: 'Bác sĩ đề xuất thời gian mới (validate không quá khứ, không trùng ca, không vi phạm giờ đệm).',
  },
  {
    category: 'API_ENDPOINT',
    name: 'PATCH /api/staff/reschedule-requests/:id/patients/:appointmentId',
    detail: 'Nhân viên ghi nhận kết quả liên hệ: chuyển sang khung đề xuất, chọn khung thay thế hoặc hủy theo yêu cầu.',
  },
  {
    category: 'API_ENDPOINT',
    name: 'POST /api/staff/reschedule-requests/:id/reject',
    detail: 'Từ chối đề xuất đổi lịch kèm lý do và mở lại tiếp nhận cho khung cũ.',
  },
  {
    category: 'API_ENDPOINT',
    name: 'POST /api/staff/slots/auto-generate (+ /preview)',
    detail: 'Xem trước và tạo hàng loạt khung 30 phút theo khoảng giờ làm việc và thời gian đệm (10/15/30 phút).',
  },
];
