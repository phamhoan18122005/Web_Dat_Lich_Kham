import { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';
import type {
  Appointment,
  AuditEvent,
  ClinicRoom,
  Doctor,
  DoctorAccount,
  NotificationItem,
  PatientAccount,
  RescheduleHistoryItem,
  RescheduleRequest,
  Specialty,
  StaffAccount,
  TimeSlot,
  UserRole,
} from '../../src/types/clinic.js';
import { getPool } from '../config/db.js';
import {
  mapAppointmentRow,
  mapDoctorRow,
  mapNotificationRow,
  mapPatientRow,
  mapRoomRow,
  mapSlotRow,
  mapSpecialtyRow,
  mapStaffRow,
} from '../utils/mappers.js';
import { encodeSlotId } from '../utils/scheduleRules.js';

type Queryable = Pool | PoolConnection;

/** Lay danh sach chuyen khoa tu database. */
export async function fetchSpecialties(conn: Queryable = getPool()): Promise<Specialty[]> {
  const [rows] = await conn.query<RowDataPacket[]>(
    `SELECT c.\`MaChuyênKhoa\`, c.\`Tên chuyên khoa\`, c.\`Mô tả\`, c.icon, c.status
     FROM \`chuyênkhoa\` c
     ORDER BY c.\`MaChuyênKhoa\` ASC`
  );
  return rows.map(mapSpecialtyRow);
}

/** Lay danh sach phong kham tu database. */
export async function fetchRooms(conn: Queryable = getPool()): Promise<ClinicRoom[]> {
  const [rows] = await conn.query<RowDataPacket[]>(
    `SELECT p.\`MaPK\`, p.\`Tên Phòng khám\`, p.\`Vị trí\`, p.specialtyId, p.status
     FROM \`phòng khám\` p
     ORDER BY p.\`MaPK\` ASC`
  );
  return rows.map(mapRoomRow);
}

/** Lay danh sach bac si va thong tin lien quan. */
export async function fetchDoctors(conn: Queryable = getPool()): Promise<Doctor[]> {
  const [rows] = await conn.query<RowDataPacket[]>(
    `SELECT b.\`MaBacsi\`, b.\`MaChuyenKhoa\`, b.\`MãPK\`, b.\`Họ tên\`, b.\`Năm sinh\`, b.\`Trạng thái làm việc\`,
            b.title, b.experience, b.avatarUrl
     FROM \`bác sĩ\` b
     ORDER BY b.\`MaBacsi\` ASC`
  );
  return rows.map(mapDoctorRow);
}

/** Lay tai khoan gan voi ho so bac si. */
export async function fetchDoctorAccounts(
  conn: Queryable = getPool()
): Promise<DoctorAccount[]> {
  const [rows] = await conn.query<RowDataPacket[]>(
    `SELECT tk.\`MaTK\`, tk.\`Tên đăng nhập\`, tkbs.\`MaBacsi\`, tkbs.\`roleTitle\`
     FROM \`tai_khoan_bac_si\` tkbs
     JOIN \`tài khoản\` tk ON tk.\`MaTK\` = tkbs.\`Mã Tài khoản\`
     ORDER BY tkbs.\`MaBacsi\` ASC`
  );
  return rows.map((r) => ({
    id: String(r['MaTK']),
    doctorId: String(r['MaBacsi']),
    username: String(r['Tên đăng nhập']),
    password: '',
    roleTitle: String(r['roleTitle'] || 'Bác sĩ điều trị'),
  }));
}

/** Lay cac khung gio kham tu database. */
export async function fetchSlots(conn: Queryable = getPool()): Promise<TimeSlot[]> {
  const [rows] = await conn.query<RowDataPacket[]>(
    `SELECT v.\`MaKhung\`, v.\`MãBacsi\`, v.\`Ngày khám\`, v.\`Giờ bắt đầu\`, v.\`Giờ kết thúc\`,
            v.\`Số lượt nhận\`, v.\`Số lượt đã nhận\`, v.\`Số lượt còn lại\`,
            b.\`MãPK\`,
            m.status AS slotStatus, m.bufferMinutes, m.pendingRescheduleRequestId
     FROM \`v_khung_kham\` v
     JOIN \`bác sĩ\` b ON b.\`MaBacsi\` = v.\`MãBacsi\`
     LEFT JOIN \`khungkham_meta\` m ON m.\`MaKhung\` = v.\`MaKhung\` AND m.\`MãBacsi\` = v.\`MãBacsi\`
     ORDER BY v.\`Ngày khám\` DESC, v.\`Giờ bắt đầu\` ASC, v.\`MãBacsi\` ASC`
  );
  return rows.map(mapSlotRow);
}

/** Lay lich hen cung lich su trang thai. */
export async function fetchAppointments(
  conn: Queryable = getPool(),
  filters?: { patientId?: string; doctorId?: string }
): Promise<Appointment[]> {
  const whereClauses: string[] = [];
  const params: unknown[] = [];

  if (filters?.patientId) {
    whereClauses.push('v.`MãNDL` = ?');
    params.push(filters.patientId);
  }
  if (filters?.doctorId) {
    whereClauses.push('v.`MãBacsi` = ?');
    params.push(filters.doctorId);
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
  const [rows] = await conn.query<RowDataPacket[]>(
    `SELECT v.*,
            nd.\`Năm sinh\` AS patientBirthYear,
            nd.\`SĐT\` AS patientPhone,
            nd.\`Email\` AS patientEmail,
            b.\`MaChuyenKhoa\`,
            b.\`MãPK\`,
            apt.reason,
            apt.cancelReason,
            apt.queueNumber AS queueNumber
     FROM \`v_chi_tiet_lich_hen\` v
     JOIN \`lịch hẹn\` apt ON apt.\`MaLich\` = v.\`MaLich\`
     JOIN \`người đặt lịch\` nd ON nd.\`MaND\` = v.\`MãNDL\`
     JOIN \`bác sĩ\` b ON b.\`MaBacsi\` = v.\`MãBacsi\`
     ${whereSql}
     ORDER BY v.\`Ngày đặt\` DESC, v.\`MaLich\` DESC`,
    params
  );

  if (rows.length === 0) return [];

  const maLichList = rows.map((r) => String(r['MaLich']));
  const [auditRows] = await conn.query<RowDataPacket[]>(
    `SELECT * FROM \`lichhen_audit_trail\` WHERE \`MaLich\` IN (?) ORDER BY \`timestamp\` ASC, \`id\` ASC`,
    [maLichList]
  );

  const auditMap = new Map<string, AuditEvent[]>();
  for (const ar of auditRows) {
    const key = String(ar['MaLich']);
    const list = auditMap.get(key) || [];
    list.push({
      id: String(ar.id),
      timestamp: String(ar.timestamp),
      actor: String(ar.actor),
      action: String(ar.action),
      detail: String(ar.detail),
      tone: (ar.tone as AuditEvent['tone']) || 'primary',
    });
    auditMap.set(key, list);
  }

  return rows.map((r) => mapAppointmentRow(r, auditMap.get(String(r['MaLich'])) || []));
}

/** Lay yeu cau doi lich kem benh nhan bi anh huong va lich su. */
export async function fetchRescheduleRequests(
  conn: Queryable = getPool(),
  doctorId?: string
): Promise<RescheduleRequest[]> {
  const whereSql = doctorId ? 'WHERE drr.`doctorId` = ?' : '';
  const params = doctorId ? [doctorId] : [];

  const [reqRows] = await conn.query<RowDataPacket[]>(
    `SELECT * FROM \`doctor_reschedule_requests\` drr ${whereSql} ORDER BY drr.\`createdAt\` DESC`,
    params
  );
  if (reqRows.length === 0) return [];

  const reqIds = reqRows.map((r) => String(r.id));
  const [patientRows] = await conn.query<RowDataPacket[]>(
    `SELECT rap.*, l.\`MãNDL\`, nd.\`Họ tên\` AS patientName, nd.\`SĐT\` AS patientPhone
     FROM \`reschedule_affected_patients\` rap
     JOIN \`lịch hẹn\` l ON l.\`MaLich\` = rap.\`appointmentId\`
     JOIN \`người đặt lịch\` nd ON nd.\`MaND\` = l.\`MãNDL\`
     WHERE rap.\`requestId\` IN (?)`,
    [reqIds]
  );

  const [historyRows] = await conn.query<RowDataPacket[]>(
    `SELECT * FROM \`reschedule_request_histories\`
     WHERE \`requestId\` IN (?)
     ORDER BY \`timestamp\` ASC, \`id\` ASC`,
    [reqIds]
  );

  const patientsByReq = new Map<string, RescheduleRequest['affectedPatients']>();
  for (const pr of patientRows) {
    const key = String(pr.requestId);
    const list = patientsByReq.get(key) || [];
    list.push({
      appointmentId: String(pr.appointmentId),
      appointmentCode: String(pr.appointmentId),
      patientId: String(pr['MãNDL']),
      patientCode: String(pr['MãNDL']),
      patientName: String(pr.patientName),
      patientPhone: String(pr.patientPhone),
      contactStatus: pr.contactStatus,
      contactNote: pr.contactNote ? String(pr.contactNote) : undefined,
      resolvedSlotId: pr.resolvedSlotId ? String(pr.resolvedSlotId) : undefined,
      resolvedSlotSummary: pr.resolvedSlotSummary ? String(pr.resolvedSlotSummary) : undefined,
      updatedAt: pr.updatedAt ? String(pr.updatedAt) : undefined,
      updatedBy: pr.updatedBy ? String(pr.updatedBy) : undefined,
    });
    patientsByReq.set(key, list);
  }

  const historyByReq = new Map<string, RescheduleHistoryItem[]>();
  for (const hr of historyRows) {
    const key = String(hr.requestId);
    const list = historyByReq.get(key) || [];
    list.push({
      id: String(hr.id),
      timestamp: String(hr.timestamp),
      actorRole: hr.actorRole,
      actorName: String(hr.actorName),
      action: String(hr.action),
      detail: String(hr.detail),
    });
    historyByReq.set(key, list);
  }

  return reqRows.map((r) => ({
    id: String(r.id),
    code: String(r.code),
    doctorId: String(r.doctorId),
    sourceSlotId: encodeSlotId(String(r.sourceMaKhung), String(r.sourceDoctorId)),
    oldDate: String(r.oldDate),
    oldStartTime: String(r.oldStartTime),
    oldEndTime: String(r.oldEndTime),
    roomId: String(r.roomId),
    proposedDate: String(r.proposedDate),
    proposedStartTime: String(r.proposedStartTime),
    proposedEndTime: String(r.proposedEndTime),
    reason: String(r.reason),
    status: r.status,
    rejectionReason: r.rejectionReason ? String(r.rejectionReason) : undefined,
    createdAt: String(r.createdAt),
    updatedAt: String(r.updatedAt),
    affectedPatients: patientsByReq.get(String(r.id)) || [],
    history: historyByReq.get(String(r.id)) || [],
  }));
}

/** Lay danh sach ho so benh nhan. */
export async function fetchPatients(
  conn: Queryable = getPool(),
  onlyPatientId?: string
): Promise<PatientAccount[]> {
  const whereSql = onlyPatientId ? 'WHERE nd.`MaND` = ?' : '';
  const params = onlyPatientId ? [onlyPatientId] : [];
  const [rows] = await conn.query<RowDataPacket[]>(
    `SELECT nd.*, tk.\`Tên đăng nhập\`
     FROM \`người đặt lịch\` nd
     JOIN \`tài khoản\` tk ON tk.\`MaTK\` = nd.\`Mã Tài khoản\`
     ${whereSql}
     ORDER BY nd.\`MaND\` ASC`,
    params
  );
  return rows.map(mapPatientRow);
}

/** Lay danh sach nhan vien. */
export async function fetchStaffList(conn: Queryable = getPool()): Promise<StaffAccount[]> {
  const [rows] = await conn.query<RowDataPacket[]>(
    `SELECT nv.*, tk.\`Tên đăng nhập\`
     FROM \`nhân viên\` nv
     JOIN \`tài khoản\` tk ON tk.\`MaTK\` = nv.\`Mã Tài khoản\`
     ORDER BY nv.\`MaNV\` ASC`
  );
  return rows.map(mapStaffRow);
}

/** Lay thong bao theo nguoi nhan. */
export async function fetchNotifications(
  conn: Queryable = getPool(),
  role: UserRole,
  doctorId?: string
): Promise<NotificationItem[]> {
  const [rows] = await conn.query<RowDataPacket[]>(
    `SELECT * FROM \`notifications\`
     WHERE (\`targetRole\` IS NULL OR \`targetRole\` = 'ALL' OR \`targetRole\` = ?)
       AND (? <> 'DOCTOR' OR \`targetDoctorId\` IS NULL OR \`targetDoctorId\` = ?)
     ORDER BY \`createdAt\` DESC
     LIMIT 50`,
    [role, role, doctorId || '']
  );
  return rows.map(mapNotificationRow);
}

/** Tim ma nhan vien mac dinh cho nghiep vu. */
export async function getDefaultStaffMaNV(conn: Queryable = getPool()): Promise<string> {
  const [rows] = await conn.query<RowDataPacket[]>(
    `SELECT \`MaNV\` FROM \`nhân viên\` ORDER BY \`MaNV\` ASC LIMIT 1`
  );
  if (rows.length === 0) {
    throw new Error('Hệ thống chưa có dữ liệu nhân viên trong bảng `nhân viên`.');
  }
  return String(rows[0]['MaNV']);
}
