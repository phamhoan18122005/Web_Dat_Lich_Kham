import { RowDataPacket } from 'mysql2/promise';
import type {
  ActiveStatus,
  Appointment,
  AppointmentStatus,
  AuditEvent,
  ClinicRoom,
  Doctor,
  NotificationItem,
  PatientAccount,
  Specialty,
  StaffAccount,
  TimeSlot,
  UserRole,
} from '../../src/types/clinic.js';
import { encodeSlotId, normalizeHHMM } from './scheduleRules.js';

/** Chuyen ma vai tro database sang kieu vai tro ung dung. */
export function mapDbRoleToAppRole(dbRole: string): UserRole {
  if (dbRole === 'NHAN_VIEN') return 'STAFF';
  if (dbRole === 'BAC_SI') return 'DOCTOR';
  return 'PATIENT';
}

/** Chuyen vai tro ung dung sang ma luu trong database. */
export function mapAppRoleToDbRole(appRole: UserRole): 'NGUOI_DAT_LICH' | 'NHAN_VIEN' | 'BAC_SI' {
  if (appRole === 'STAFF') return 'NHAN_VIEN';
  if (appRole === 'DOCTOR') return 'BAC_SI';
  return 'NGUOI_DAT_LICH';
}

/** Chuyen trang thai bac si tu database sang kieu ung dung. */
export function mapDbDoctorStatus(dbStatus: string): ActiveStatus {
  return dbStatus === 'DANG_LAM_VIEC' ? 'ACTIVE' : 'INACTIVE';
}

/** Chuyen trang thai bac si tu ung dung sang gia tri database. */
export function mapAppDoctorStatus(status: ActiveStatus): 'DANG_LAM_VIEC' | 'TAM_NGHI' {
  return status === 'ACTIVE' ? 'DANG_LAM_VIEC' : 'TAM_NGHI';
}

/** Chuyen trang thai lich hen database sang kieu ung dung. */
export function mapDbAppointmentStatus(dbStatus: string): AppointmentStatus {
  switch (dbStatus) {
    case 'DA_DEN':
      return 'ARRIVED';
    case 'HOAN_THANH':
      return 'COMPLETED';
    case 'DA_HUY':
    case 'VANG_MAT':
      return 'CANCELLED';
    case 'DA_DAT':
    default:
      return 'BOOKED';
  }
}

/** Chuyen trang thai lich hen ung dung sang gia tri database. */
export function mapAppAppointmentStatusToDb(
  status: AppointmentStatus | 'ABSENT'
): 'DA_DAT' | 'DA_DEN' | 'HOAN_THANH' | 'DA_HUY' | 'VANG_MAT' {
  switch (status) {
    case 'ARRIVED':
      return 'DA_DEN';
    case 'COMPLETED':
      return 'HOAN_THANH';
    case 'CANCELLED':
      return 'DA_HUY';
    case 'ABSENT':
      return 'VANG_MAT';
    case 'BOOKED':
    default:
      return 'DA_DAT';
  }
}

const DEFAULT_SPECIALTY_ICONS: Record<string, string> = {
  CK01: 'health_and_safety',
  CK02: 'cardiology',
  CK03: 'dermatology',
  CK04: 'hearing',
  CK05: 'pregnant_woman',
  CK06: 'child_care',
  CK07: 'visibility',
  CK08: 'dentistry',
  CK09: 'neurology',
  CK10: 'orthopedics',
};

/** Chuyen dong chuyen khoa database thanh doi tuong ung dung. */
export function mapSpecialtyRow(row: RowDataPacket): Specialty {
  const code = String(row['MaChuyênKhoa']);
  return {
    id: code,
    code,
    name: String(row['Tên chuyên khoa']),
    description: row['Mô tả'] ? String(row['Mô tả']) : '',
    icon: row.icon ? String(row.icon) : DEFAULT_SPECIALTY_ICONS[code] || 'medical_services',
    status: row.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
  };
}

/** Chuyen dong phong kham database thanh doi tuong ung dung. */
export function mapRoomRow(row: RowDataPacket): ClinicRoom {
  const code = String(row['MaPK']);
  return {
    id: code,
    code,
    name: String(row['Tên Phòng khám']),
    location: String(row['Vị trí']),
    specialtyId: row.specialtyId ? String(row.specialtyId) : undefined,
    status: row.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
  };
}

/** Chuyen dong bac si database thanh doi tuong ung dung. */
export function mapDoctorRow(row: RowDataPacket): Doctor {
  const code = String(row['MaBacsi']);
  return {
    id: code,
    code,
    fullName: String(row['Họ tên']),
    title: row.title ? String(row.title) : 'Bác sĩ chuyên khoa',
    specialtyId: String(row['MaChuyenKhoa']),
    roomId: String(row['MãPK']),
    avatarUrl: row.avatarUrl ? String(row.avatarUrl) : '',
    experience: row.experience ? String(row.experience) : 'Bác sĩ điều trị',
    status: mapDbDoctorStatus(String(row['Trạng thái làm việc'])),
  };
}

/** Chuyen dong khung gio database thanh doi tuong ung dung. */
export function mapSlotRow(row: RowDataPacket): TimeSlot {
  const maKhung = String(row['MaKhung']);
  const maBacsi = String(row['MãBacsi']);
  return {
    id: encodeSlotId(maKhung, maBacsi),
    doctorId: maBacsi,
    roomId: String(row['MãPK'] || ''),
    date: String(row['Ngày khám']),
    startTime: normalizeHHMM(String(row['Giờ bắt đầu'])),
    endTime: normalizeHHMM(String(row['Giờ kết thúc'])),
    capacity: Number(row['Số lượt nhận']),
    bookedCount: Number(row['Số lượt đã nhận'] || 0),
    status: row.slotStatus === 'CLOSED' ? 'CLOSED' : 'OPEN',
    bufferMinutes: row.bufferMinutes != null ? Number(row.bufferMinutes) : 15,
    pendingRescheduleRequestId: row.pendingRescheduleRequestId
      ? String(row.pendingRescheduleRequestId)
      : undefined,
  };
}

/** Chuyen dong benh nhan database thanh doi tuong ung dung. */
export function mapPatientRow(row: RowDataPacket): PatientAccount {
  return {
    id: String(row['MaND']),
    patientCode: String(row['MaND']),
    username: String(row['Tên đăng nhập'] || ''),
    password: '',
    fullName: String(row['Họ tên']),
    birthYear: Number(row['Năm sinh']),
    phone: String(row['SĐT']),
    email: row['Email'] ? String(row['Email']) : '',
    avatarUrl: '',
  };
}

/** Chuyen dong nhan vien database thanh doi tuong ung dung. */
export function mapStaffRow(row: RowDataPacket): StaffAccount {
  return {
    id: String(row['MaNV']),
    staffCode: String(row['MaNV']),
    username: String(row['Tên đăng nhập'] || ''),
    password: '',
    fullName: String(row['Họ tên']),
    roleTitle: 'Nhân viên điều phối',
    department: 'Tiếp nhận & Điều phối',
    avatarUrl: '',
  };
}

/** Chuyen dong lich hen va lich su thanh doi tuong ung dung. */
export function mapAppointmentRow(
  row: RowDataPacket,
  auditTrail: AuditEvent[] = []
): Appointment {
  const dbStatus = String(row['Trạng thái']);
  const maKhung = String(row['MãKhung']);
  const maBacsi = String(row['MãBacsi']);
  const createdAtRaw = String(row['Ngày đặt'] || '');
  const createdAt = createdAtRaw.slice(0, 16);

  const fallbackAudit: AuditEvent[] =
    auditTrail.length > 0
      ? auditTrail
      : [
          {
            id: `ev-init-${row['MaLich']}`,
            timestamp: createdAtRaw,
            actor: `${row['Tên người đặt']} (Người đặt lịch)`,
            action: 'Đặt lịch khám',
            detail: `Lịch hẹn ${row['MaLich']} (${dbStatus}) tại ${row['Tên Phòng khám']}.`,
            tone: dbStatus === 'DA_HUY' || dbStatus === 'VANG_MAT' ? 'error' : 'primary',
          },
        ];

  return {
    id: String(row['MaLich']),
    code: String(row['MaLich']),
    patientId: String(row['MãNDL']),
    patientCode: String(row['MãNDL']),
    patientName: String(row['Tên người đặt']),
    patientBirthYear: Number(row['patientBirthYear'] || 1990),
    patientPhone: String(row['patientPhone'] || ''),
    patientEmail: row['patientEmail'] ? String(row['patientEmail']) : undefined,
    doctorId: maBacsi,
    specialtyId: String(row['MaChuyenKhoa'] || ''),
    roomId: String(row['MãPK'] || ''),
    slotId: encodeSlotId(maKhung, maBacsi),
    date: String(row['Ngày khám']),
    startTime: normalizeHHMM(String(row['Giờ bắt đầu'])),
    endTime: normalizeHHMM(String(row['Giờ kết thúc'])),
    status: mapDbAppointmentStatus(dbStatus),
    queueNumber: row.queueNumber == null ? undefined : Number(row.queueNumber),
    reason: row.reason ? String(row.reason) : undefined,
    cancelReason: row.cancelReason
      ? String(row.cancelReason)
      : dbStatus === 'VANG_MAT'
        ? 'Vắng mặt (VANG_MAT)'
        : undefined,
    createdAt,
    auditTrail: fallbackAudit,
  };
}

/** Chuyen dong thong bao database thanh doi tuong ung dung. */
export function mapNotificationRow(row: RowDataPacket): NotificationItem {
  return {
    id: String(row.id),
    title: String(row.title),
    message: String(row.message),
    time: String(row.timeLabel || 'Vừa xong'),
    read: Boolean(row.isRead),
    tone: (row.tone as NotificationItem['tone']) || 'primary',
    targetRole: row.targetRole ? (String(row.targetRole) as NotificationItem['targetRole']) : 'ALL',
    targetDoctorId: row.targetDoctorId ? String(row.targetDoctorId) : undefined,
    targetRoute: row.targetRoute ? (String(row.targetRoute) as NotificationItem['targetRoute']) : undefined,
  };
}
