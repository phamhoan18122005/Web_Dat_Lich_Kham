import { Router } from 'express';
import { RowDataPacket } from 'mysql2/promise';
import type { AppointmentStatus } from '../../src/types/clinic.js';
import { getPool, withTransaction } from '../config/db.js';
import { asyncHandler, HttpError, requireAuth, requireRole } from '../middleware/auth.js';
import { fetchAppointments, fetchSlots } from '../services/clinicDataService.js';
import {
  computeNextPrefixedCode,
  decodeSlotId,
  isPastDateTime,
  normalizeHHMM,
  nowTimestamp,
  timesOverlap,
} from '../utils/scheduleRules.js';

export const appointmentRouter = Router();

// Doc du lieu lich hen kham qua endpoint GET /appointments.
appointmentRouter.get(
  '/appointments',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const pool = getPool();
    const appointments =
      user.role === 'PATIENT'
        ? await fetchAppointments(pool, { patientId: user.profileId })
        : user.role === 'DOCTOR'
          ? await fetchAppointments(pool, { doctorId: user.profileId })
          : await fetchAppointments(pool);

    res.json({ ok: true, appointments });
  })
);

// Tao hoac xu ly moi lich hen kham qua endpoint POST /appointments.
appointmentRouter.post(
  '/appointments',
  requireAuth,
  requireRole('PATIENT'),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const { slotId, patientName, birthYear, phone, reason } = req.body as {
      slotId?: string;
      patientName?: string;
      birthYear?: number;
      phone?: string;
      reason?: string;
    };

    if (!slotId) throw new HttpError(400, 'Vui lòng chọn khung giờ khám.');
    const parsedSlot = decodeSlotId(slotId);
    if (!parsedSlot) throw new HttpError(400, 'Mã khung giờ không hợp lệ.');

    const createdMaLich = await withTransaction(async (conn) => {
      // Khóa dòng khung khám để tránh race-condition vượt sức chứa
      const [slotRows] = await conn.query<RowDataPacket[]>(
        `SELECT k.*, b.\`Họ tên\` AS doctorName, b.\`Trạng thái làm việc\` AS doctorStatus,
                COALESCE(m.\`status\`, 'OPEN') AS slotStatus, m.\`pendingRescheduleRequestId\`
         FROM \`khung khám\` k
         JOIN \`bác sĩ\` b ON b.\`MaBacsi\` = k.\`MãBacsi\`
         LEFT JOIN \`khungkham_meta\` m ON m.\`MaKhung\` = k.\`MaKhung\` AND m.\`MãBacsi\` = k.\`MãBacsi\`
         WHERE k.\`MaKhung\` = ? AND k.\`MãBacsi\` = ?
         FOR UPDATE`,
        [parsedSlot.maKhung, parsedSlot.maBacsi]
      );

      if (slotRows.length === 0) {
        throw new HttpError(404, 'Không tìm thấy khung giờ đã chọn.');
      }

      const slot = slotRows[0];
      const slotDate = String(slot['Ngày khám']);
      const slotStart = normalizeHHMM(String(slot['Giờ bắt đầu']));
      const slotEnd = normalizeHHMM(String(slot['Giờ kết thúc']));
      const capacity = Number(slot['Số lượt nhận']);

      if (isPastDateTime(slotDate, slotStart)) {
        throw new HttpError(
          400,
          'Không thể đặt lịch vào khung giờ đã qua so với thời điểm hiện tại.'
        );
      }
      if (slot.pendingRescheduleRequestId) {
        throw new HttpError(
          400,
          'Khung giờ này đang tạm ngừng nhận lịch mới do bác sĩ đề xuất điều chỉnh giờ khám.'
        );
      }
      if (slot.slotStatus !== 'OPEN') {
        throw new HttpError(400, 'Khung giờ này đã bị đóng tiếp nhận.');
      }
      if (slot.doctorStatus !== 'DANG_LAM_VIEC') {
        throw new HttpError(400, 'Bác sĩ phụ trách hiện đang tạm ngừng tiếp nhận.');
      }

      const [countRows] = await conn.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS cnt FROM \`lịch hẹn\`
         WHERE \`MãKhung\` = ? AND \`MãBacsi\` = ? AND \`Trạng thái\` <> 'DA_HUY'`,
        [parsedSlot.maKhung, parsedSlot.maBacsi]
      );
      const bookedCount = Number(countRows[0].cnt);
      if (bookedCount >= capacity) {
        throw new HttpError(400, 'Khung giờ này đã đạt tối đa sức chứa (ĐÃ ĐẦY).');
      }

      // Kiểm tra trùng khung giờ của cùng người đặt lịch
      const [patApts] = await conn.query<RowDataPacket[]>(
        `SELECT l.\`MaLich\`, k.\`Ngày khám\`, k.\`Giờ bắt đầu\`, k.\`Giờ kết thúc\`
         FROM \`lịch hẹn\` l
         JOIN \`khung khám\` k ON k.\`MaKhung\` = l.\`MãKhung\` AND k.\`MãBacsi\` = l.\`MãBacsi\`
         WHERE l.\`MãNDL\` = ? AND l.\`Trạng thái\` IN ('DA_DAT', 'DA_DEN') AND k.\`Ngày khám\` = ?`,
        [user.profileId, slotDate]
      );

      for (const existing of patApts) {
        const exStart = normalizeHHMM(String(existing['Giờ bắt đầu']));
        const exEnd = normalizeHHMM(String(existing['Giờ kết thúc']));
        if (timesOverlap(exStart, exEnd, slotStart, slotEnd)) {
          throw new HttpError(
            409,
            `Bạn đã có lịch hẹn ${existing['MaLich']} trùng khung giờ (${exStart} - ${exEnd}) vào ngày ${slotDate}. Mỗi người bệnh không được giữ 2 lịch hẹn trùng thời gian.`
          );
        }
      }

      // Cập nhật thông tin liên hệ nếu người đặt cập nhật khi đặt
      const [ndRows] = await conn.query<RowDataPacket[]>(
        `SELECT * FROM \`người đặt lịch\` WHERE \`MaND\` = ?`,
        [user.profileId]
      );
      const finalName = String(patientName || ndRows[0]?.['Họ tên'] || user.fullName).trim();
      const finalPhone = String(phone || ndRows[0]?.['SĐT'] || '').replace(/\s+/g, '');
      const finalBirthYear = Number(birthYear || ndRows[0]?.['Năm sinh'] || 1990);

      if (finalName && finalPhone) {
        await conn.query(
          `UPDATE \`người đặt lịch\` SET \`Họ tên\` = ?, \`Năm sinh\` = ?, \`SĐT\` = ? WHERE \`MaND\` = ?`,
          [finalName, finalBirthYear, finalPhone, user.profileId]
        );
      }

      const [lhRows] = await conn.query<RowDataPacket[]>(`SELECT \`MaLich\` FROM \`lịch hẹn\``);
      const newMaLich = computeNextPrefixedCode(
        lhRows.map((r) => String(r['MaLich'])),
        'LH',
        2,
        36
      );

      const ts = nowTimestamp();
      // Tuân thủ CHECK constraint `lịch hẹn_chk_1`: DA_DAT => MãNV IS NULL và 3 cột thời gian IS NULL
      await conn.query(
        `INSERT INTO \`lịch hẹn\` (\`MaLich\`, \`MãNDL\`, \`MãNV\`, \`MãKhung\`, \`MãBacsi\`, \`Ngày đặt\`, \`Trạng thái\`)
         VALUES (?, ?, NULL, ?, ?, ?, 'DA_DAT')`,
        [newMaLich, user.profileId, parsedSlot.maKhung, parsedSlot.maBacsi, ts]
      );

      const cleanReason =
        String(reason || '').trim() || 'Khám chuyên khoa theo lịch hẹn trực tuyến.';
      await conn.query(
        `UPDATE \`lịch hẹn\` SET \`reason\` = ? WHERE \`MaLich\` = ?`,
        [cleanReason, newMaLich]
      );

      await conn.query(
        `INSERT INTO \`lichhen_audit_trail\` (\`id\`, \`MaLich\`, \`timestamp\`, \`actor\`, \`action\`, \`detail\`, \`tone\`)
         VALUES (?, ?, ?, ?, ?, ?, 'primary')`,
        [
          `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          newMaLich,
          ts,
          `${finalName} (Người bệnh)`,
          'Đặt lịch khám mới',
          `Tạo lịch hẹn ${newMaLich} với ${slot.doctorName} (${slotStart} - ${slotEnd}, ${slotDate}).`,
        ]
      );

      await conn.query(
        `INSERT INTO \`notifications\` (\`id\`, \`title\`, \`message\`, \`timeLabel\`, \`isRead\`, \`tone\`, \`targetRole\`, \`targetRoute\`)
         VALUES (?, ?, ?, 'Vừa xong', 0, 'success', 'PATIENT', 'appointment-detail')`,
        [
          `noti-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          `Đặt lịch thành công (${newMaLich})`,
          `${slot.doctorName} • ${slotStart} - ${slotEnd} ngày ${slotDate}.`,
        ]
      );

      return newMaLich;
    });

    const [appointments, slots] = await Promise.all([
      fetchAppointments(getPool(), { patientId: user.profileId }),
      fetchSlots(getPool()),
    ]);
    const appointment = appointments.find((a) => a.id === createdMaLich);
    res.status(201).json({ ok: true, appointment, appointments, slots });
  })
);

// Thay doi mot phan lich hen kham qua endpoint PATCH /appointments/:id/reschedule.
appointmentRouter.patch(
  '/appointments/:id/reschedule',
  requireAuth,
  requireRole('PATIENT'),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const maLich = req.params.id;
    const { newSlotId } = req.body as { newSlotId?: string };

    if (!newSlotId) throw new HttpError(400, 'Vui lòng chọn khung giờ mới.');
    const parsedNewSlot = decodeSlotId(newSlotId);
    if (!parsedNewSlot) throw new HttpError(400, 'Mã khung giờ mới không hợp lệ.');

    await withTransaction(async (conn) => {
      const [aptRows] = await conn.query<RowDataPacket[]>(
        `SELECT l.*, k.\`Ngày khám\`, k.\`Giờ bắt đầu\`, k.\`Giờ kết thúc\`, nd.\`Họ tên\` AS patientName
         FROM \`lịch hẹn\` l
         JOIN \`khung khám\` k ON k.\`MaKhung\` = l.\`MãKhung\` AND k.\`MãBacsi\` = l.\`MãBacsi\`
         JOIN \`người đặt lịch\` nd ON nd.\`MaND\` = l.\`MãNDL\`
         WHERE l.\`MaLich\` = ?
         FOR UPDATE`,
        [maLich]
      );
      if (aptRows.length === 0) throw new HttpError(404, 'Không tìm thấy lịch hẹn.');
      const apt = aptRows[0];

      if (String(apt['MãNDL']) !== user.profileId) {
        throw new HttpError(403, 'Bạn không có quyền thao tác trên lịch hẹn này.');
      }
      if (apt['Trạng thái'] !== 'DA_DAT') {
        throw new HttpError(400, 'Chỉ được đổi lịch đối với lịch hẹn ở trạng thái BOOKED (Đã đặt).');
      }
      const oldDate = String(apt['Ngày khám']);
      const oldStart = normalizeHHMM(String(apt['Giờ bắt đầu']));
      const oldEnd = normalizeHHMM(String(apt['Giờ kết thúc']));

      if (isPastDateTime(oldDate, oldStart)) {
        throw new HttpError(400, 'Không thể đổi lịch hẹn có thời điểm khám đã qua.');
      }

      if (
        parsedNewSlot.maKhung === String(apt['MãKhung']) &&
        parsedNewSlot.maBacsi === String(apt['MãBacsi'])
      ) {
        throw new HttpError(400, 'Bạn đang chọn đúng khung giờ hiện tại.');
      }

      const [newSlotRows] = await conn.query<RowDataPacket[]>(
        `SELECT k.*, COALESCE(m.\`status\`, 'OPEN') AS slotStatus, m.\`pendingRescheduleRequestId\`
         FROM \`khung khám\` k
         LEFT JOIN \`khungkham_meta\` m ON m.\`MaKhung\` = k.\`MaKhung\` AND m.\`MãBacsi\` = k.\`MãBacsi\`
         WHERE k.\`MaKhung\` = ? AND k.\`MãBacsi\` = ?
         FOR UPDATE`,
        [parsedNewSlot.maKhung, parsedNewSlot.maBacsi]
      );
      if (newSlotRows.length === 0) throw new HttpError(404, 'Không tìm thấy khung giờ mới.');
      const ns = newSlotRows[0];

      const nsDate = String(ns['Ngày khám']);
      const nsStart = normalizeHHMM(String(ns['Giờ bắt đầu']));
      const nsEnd = normalizeHHMM(String(ns['Giờ kết thúc']));
      const nsCap = Number(ns['Số lượt nhận']);

      if (isPastDateTime(nsDate, nsStart)) {
        throw new HttpError(400, 'Không thể đổi lịch sang thời điểm đã qua.');
      }
      if (ns.pendingRescheduleRequestId) {
        throw new HttpError(
          400,
          'Khung giờ này đang tạm ngừng nhận mới do bác sĩ yêu cầu đổi lịch.'
        );
      }

      const [cntRows] = await conn.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS cnt FROM \`lịch hẹn\`
         WHERE \`MãKhung\` = ? AND \`MãBacsi\` = ? AND \`Trạng thái\` <> 'DA_HUY'`,
        [parsedNewSlot.maKhung, parsedNewSlot.maBacsi]
      );
      if (ns.slotStatus !== 'OPEN' || Number(cntRows[0].cnt) >= nsCap) {
        throw new HttpError(400, 'Khung giờ mới không còn chỗ trống khả dụng.');
      }

      const [patApts] = await conn.query<RowDataPacket[]>(
        `SELECT l.\`MaLich\`, k.\`Giờ bắt đầu\`, k.\`Giờ kết thúc\`
         FROM \`lịch hẹn\` l
         JOIN \`khung khám\` k ON k.\`MaKhung\` = l.\`MãKhung\` AND k.\`MãBacsi\` = l.\`MãBacsi\`
         WHERE l.\`MaLich\` <> ? AND l.\`MãNDL\` = ? AND l.\`Trạng thái\` IN ('DA_DAT', 'DA_DEN') AND k.\`Ngày khám\` = ?`,
        [maLich, user.profileId, nsDate]
      );
      for (const ex of patApts) {
        const exStart = normalizeHHMM(String(ex['Giờ bắt đầu']));
        const exEnd = normalizeHHMM(String(ex['Giờ kết thúc']));
        if (timesOverlap(exStart, exEnd, nsStart, nsEnd)) {
          throw new HttpError(
            409,
            `Khung giờ mới trùng với lịch hẹn ${ex['MaLich']} (${exStart} - ${exEnd}).`
          );
        }
      }

      await conn.query(
        `UPDATE \`lịch hẹn\` SET \`MãKhung\` = ?, \`MãBacsi\` = ? WHERE \`MaLich\` = ?`,
        [parsedNewSlot.maKhung, parsedNewSlot.maBacsi, maLich]
      );

      await conn.query(
        `INSERT INTO \`lichhen_audit_trail\` (\`id\`, \`MaLich\`, \`timestamp\`, \`actor\`, \`action\`, \`detail\`, \`tone\`)
         VALUES (?, ?, ?, ?, 'Đổi khung giờ khám', ?, 'warning')`,
        [
          `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          maLich,
          nowTimestamp(),
          `${apt.patientName} (Người bệnh)`,
          `Chuyển từ ${oldStart} - ${oldEnd} (${oldDate}) sang ${nsStart} - ${nsEnd} (${nsDate}). Giữ nguyên mã ${maLich}.`,
        ]
      );
    });

    const [appointments, slots] = await Promise.all([
      fetchAppointments(getPool(), { patientId: user.profileId }),
      fetchSlots(getPool()),
    ]);
    res.json({ ok: true, appointments, slots });
  })
);

// Thay doi mot phan lich hen kham qua endpoint PATCH /appointments/:id/cancel.
appointmentRouter.patch(
  '/appointments/:id/cancel',
  requireAuth,
  requireRole('PATIENT'),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const maLich = req.params.id;
    const { reason, note } = req.body as { reason?: string; note?: string };

    await withTransaction(async (conn) => {
      const [aptRows] = await conn.query<RowDataPacket[]>(
        `SELECT l.*, k.\`Ngày khám\`, k.\`Giờ bắt đầu\`, nd.\`Họ tên\` AS patientName
         FROM \`lịch hẹn\` l
         JOIN \`khung khám\` k ON k.\`MaKhung\` = l.\`MãKhung\` AND k.\`MãBacsi\` = l.\`MãBacsi\`
         JOIN \`người đặt lịch\` nd ON nd.\`MaND\` = l.\`MãNDL\`
         WHERE l.\`MaLich\` = ?
         FOR UPDATE`,
        [maLich]
      );
      if (aptRows.length === 0) throw new HttpError(404, 'Không tìm thấy lịch hẹn.');
      const apt = aptRows[0];

      if (String(apt['MãNDL']) !== user.profileId) {
        throw new HttpError(403, 'Bạn không có quyền hủy lịch hẹn này.');
      }
      if (apt['Trạng thái'] !== 'DA_DAT') {
        throw new HttpError(400, 'Chỉ được hủy lịch hẹn ở trạng thái BOOKED (Đã đặt).');
      }
      if (isPastDateTime(String(apt['Ngày khám']), normalizeHHMM(String(apt['Giờ bắt đầu'])))) {
        throw new HttpError(400, 'Không thể hủy lịch hẹn đã quá thời gian bắt đầu khám.');
      }

      const fullReason = note?.trim()
        ? `${reason || 'Người bệnh hủy lịch'} (${note.trim()})`
        : reason || 'Người bệnh hủy lịch';

      // Tuân thủ CHECK constraint `lịch hẹn_chk_1` & `chk_3`
      await conn.query(
        `UPDATE \`lịch hẹn\`
         SET \`Trạng thái\` = 'DA_HUY',
             \`queueNumber\` = NULL,
             \`MãNV\` = NULL,
             \`Thời gian đến khám\` = NULL,
             \`Thời gian hoàn thành\` = NULL,
             \`Thời gian huỷ\` = GREATEST(NOW(), \`Ngày đặt\`)
         WHERE \`MaLich\` = ?`,
        [maLich]
      );

      await conn.query(
        `UPDATE \`lịch hẹn\` SET \`cancelReason\` = ? WHERE \`MaLich\` = ?`,
        [fullReason, maLich]
      );

      await conn.query(
        `INSERT INTO \`lichhen_audit_trail\` (\`id\`, \`MaLich\`, \`timestamp\`, \`actor\`, \`action\`, \`detail\`, \`tone\`)
         VALUES (?, ?, ?, ?, 'Hủy lịch hẹn (CANCELLED)', ?, 'error')`,
        [
          `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          maLich,
          nowTimestamp(),
          `${apt.patientName} (Người bệnh)`,
          `Lý do: ${fullReason}. Hệ thống đã hoàn trả 1 chỗ về khung giờ.`,
        ]
      );
    });

    const [appointments, slots] = await Promise.all([
      fetchAppointments(getPool(), { patientId: user.profileId }),
      fetchSlots(getPool()),
    ]);
    res.json({ ok: true, appointments, slots });
  })
);

// Thay doi mot phan lich hen kham qua endpoint PATCH /appointments/:id/status.
appointmentRouter.patch(
  '/appointments/:id/status',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const maLich = req.params.id;
    const { status } = req.body as { status?: AppointmentStatus | 'ABSENT' };

    if (!status || !['ARRIVED', 'COMPLETED', 'CANCELLED', 'ABSENT'].includes(status)) {
      throw new HttpError(400, 'Trạng thái cập nhật không hợp lệ.');
    }

    await withTransaction(async (conn) => {
      const [aptRows] = await conn.query<RowDataPacket[]>(
        `SELECT apt.*, k.\`Ngày khám\` AS examDate, apt.\`MãBacsi\` AS doctorId
         FROM \`lịch hẹn\` apt
         JOIN \`khung khám\` k ON k.\`MaKhung\` = apt.\`MãKhung\` AND k.\`MãBacsi\` = apt.\`MãBacsi\`
         WHERE apt.\`MaLich\` = ? FOR UPDATE`,
        [maLich]
      );
      if (aptRows.length === 0) throw new HttpError(404, 'Không tìm thấy lịch hẹn.');

      if (status === 'ARRIVED') {
        const appointment = aptRows[0];
        const currentStatus = String(appointment['Trạng thái']);
        if (currentStatus === 'DA_HUY' || currentStatus === 'VANG_MAT') {
          throw new HttpError(409, 'Lịch đã hủy hoặc vắng mặt không thể cấp số tiếp nhận.');
        }
        let queueNumber = appointment.queueNumber == null ? null : Number(appointment.queueNumber);
        if (queueNumber == null) {
          const doctorId = String(appointment.doctorId);
          const examDate = String(appointment.examDate).slice(0, 10);
          await conn.query(
            `INSERT INTO \`doctor_daily_sequences\` (\`doctorId\`, \`examDate\`, \`lastNumber\`)
             VALUES (?, ?, 0) ON DUPLICATE KEY UPDATE \`lastNumber\` = \`lastNumber\``,
            [doctorId, examDate]
          );
          const [sequenceRows] = await conn.query<RowDataPacket[]>(
            `SELECT \`lastNumber\` FROM \`doctor_daily_sequences\` WHERE \`doctorId\` = ? AND \`examDate\` = ? FOR UPDATE`,
            [doctorId, examDate]
          );
          queueNumber = Number(sequenceRows[0].lastNumber) + 1;
          await conn.query(
            `UPDATE \`doctor_daily_sequences\` SET \`lastNumber\` = ? WHERE \`doctorId\` = ? AND \`examDate\` = ?`,
            [queueNumber, doctorId, examDate]
          );
        }
        await conn.query(
          `UPDATE \`lịch hẹn\`
           SET \`Trạng thái\` = 'DA_DEN',
               \`queueNumber\` = ?,
               \`MãNV\` = ?,
               \`Thời gian đến khám\` = GREATEST(NOW(), \`Ngày đặt\`),
               \`Thời gian huỷ\` = NULL,
               \`Thời gian hoàn thành\` = NULL
           WHERE \`MaLich\` = ?`,
          [queueNumber, user.profileId, maLich]
        );
      } else if (status === 'COMPLETED') {
        await conn.query(
          `UPDATE \`lịch hẹn\`
           SET \`Trạng thái\` = 'HOAN_THANH',
               \`MãNV\` = ?,
               \`Thời gian đến khám\` = COALESCE(\`Thời gian đến khám\`, GREATEST(NOW(), \`Ngày đặt\`)),
               \`Thời gian hoàn thành\` = GREATEST(NOW(), COALESCE(\`Thời gian đến khám\`, GREATEST(NOW(), \`Ngày đặt\`))),
               \`Thời gian huỷ\` = NULL
           WHERE \`MaLich\` = ?`,
          [user.profileId, maLich]
        );
      } else if (status === 'ABSENT') {
        await conn.query(
          `UPDATE \`lịch hẹn\`
           SET \`Trạng thái\` = 'VANG_MAT',
               \`queueNumber\` = NULL,
               \`MãNV\` = NULL,
               \`Thời gian đến khám\` = NULL,
               \`Thời gian huỷ\` = NULL,
               \`Thời gian hoàn thành\` = NULL
           WHERE \`MaLich\` = ?`,
          [maLich]
        );
      } else {
        await conn.query(
          `UPDATE \`lịch hẹn\`
           SET \`Trạng thái\` = 'DA_HUY',
               \`queueNumber\` = NULL,
               \`MãNV\` = NULL,
               \`Thời gian đến khám\` = NULL,
               \`Thời gian hoàn thành\` = NULL,
               \`Thời gian huỷ\` = GREATEST(NOW(), \`Ngày đặt\`)
           WHERE \`MaLich\` = ?`,
          [maLich]
        );
      }

      const actionLabel =
        status === 'ARRIVED'
          ? 'Xác nhận người bệnh đã đến (ARRIVED)'
          : status === 'COMPLETED'
            ? 'Hoàn thành phiên khám (COMPLETED)'
            : `Cập nhật trạng thái (${status})`;

      await conn.query(
        `INSERT INTO \`lichhen_audit_trail\` (\`id\`, \`MaLich\`, \`timestamp\`, \`actor\`, \`action\`, \`detail\`, \`tone\`)
         VALUES (?, ?, ?, ?, ?, ?, 'secondary')`,
        [
          `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          maLich,
          nowTimestamp(),
          `${user.fullName} (Lễ tân / Điều phối)`,
          actionLabel,
          `Cập nhật trạng thái lịch hẹn ${maLich} thành ${status}.`,
        ]
      );
    });

    const [appointments, slots] = await Promise.all([
      fetchAppointments(getPool()),
      fetchSlots(getPool()),
    ]);
    res.json({ ok: true, appointments, slots });
  })
);
