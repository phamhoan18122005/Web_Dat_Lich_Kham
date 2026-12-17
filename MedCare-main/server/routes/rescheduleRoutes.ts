import { Router } from 'express';
import { RowDataPacket } from 'mysql2/promise';
import { getPool, withTransaction } from '../config/db.js';
import { asyncHandler, HttpError, requireAuth, requireRole } from '../middleware/auth.js';
import {
  fetchAppointments,
  fetchRescheduleRequests,
  fetchSlots,
  getDefaultStaffMaNV,
} from '../services/clinicDataService.js';
import {
  addMinutesToTime,
  computeNextPrefixedCode,
  decodeSlotId,
  DEFAULT_BUFFER_MINUTES,
  DEFAULT_SLOT_CAPACITY,
  encodeSlotId,
  findDoctorBufferViolation,
  findDoctorOverlapSlot,
  isPastDateTime,
  MAX_SLOT_CAPACITY,
  normalizeHHMM,
  nowFormatted,
  nowTimestamp,
  timesOverlap,
  validateFixedDuration30,
} from '../utils/scheduleRules.js';

export const rescheduleRouter = Router();

// Doc du lieu yeu cau doi lich qua endpoint GET /doctor/reschedule-requests.
rescheduleRouter.get(
  '/doctor/reschedule-requests',
  requireAuth,
  requireRole('DOCTOR', 'STAFF'),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const requests = await fetchRescheduleRequests(
      getPool(),
      user.role === 'DOCTOR' ? user.profileId : undefined
    );
    res.json({ ok: true, requests });
  })
);

// Doc du lieu yeu cau doi lich qua endpoint GET /staff/reschedule-requests.
rescheduleRouter.get(
  '/staff/reschedule-requests',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (_req, res) => {
    const requests = await fetchRescheduleRequests(getPool());
    res.json({ ok: true, requests });
  })
);

// Tao hoac xu ly moi yeu cau doi lich qua endpoint POST /doctor/reschedule-requests.
rescheduleRouter.post(
  '/doctor/reschedule-requests',
  requireAuth,
  requireRole('DOCTOR', 'STAFF'),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const { slotId, proposedDate, proposedStartTime, reason } = req.body as {
      slotId?: string;
      proposedDate?: string;
      proposedStartTime?: string;
      reason?: string;
    };

    if (!slotId) throw new HttpError(400, 'Không tìm thấy khung khám cần đổi.');
    const parsedSlot = decodeSlotId(slotId);
    if (!parsedSlot) throw new HttpError(400, 'Mã khung khám không hợp lệ.');

    if (!proposedDate || !proposedStartTime) {
      throw new HttpError(400, 'Vui lòng chọn ngày và giờ bắt đầu đề xuất.');
    }
    const cleanProposedStart = normalizeHHMM(proposedStartTime);
    const cleanReason = String(reason || '').trim();
    if (!cleanReason) {
      throw new HttpError(400, 'Vui lòng nhập lý do đề xuất thay đổi lịch khám.');
    }

    const createdId = await withTransaction(async (conn) => {
      const slots = await fetchSlots(conn);
      const slot = slots.find((s) => s.id === slotId);
      if (!slot) throw new HttpError(404, 'Không tìm thấy khung khám cần đổi.');

      if (user.role === 'DOCTOR' && slot.doctorId !== user.profileId) {
        throw new HttpError(
          403,
          'Bạn chỉ được phép xem và gửi yêu cầu thay đổi lịch của chính mình.'
        );
      }
      if (slot.pendingRescheduleRequestId) {
        throw new HttpError(
          400,
          'Khung khám này đã có một yêu cầu đổi lịch đang ở trạng thái PENDING.'
        );
      }
      if (isPastDateTime(slot.date, slot.startTime)) {
        throw new HttpError(
          400,
          'Không thể đề xuất thay đổi khung khám đã qua thời điểm bắt đầu.'
        );
      }
      if (isPastDateTime(proposedDate, cleanProposedStart)) {
        throw new HttpError(
          400,
          'Không thể đề xuất chuyển sang thời điểm đã qua so với hiện tại.'
        );
      }
      if (proposedDate === slot.date && cleanProposedStart === slot.startTime) {
        throw new HttpError(400, 'Thời gian đề xuất mới phải khác với khung giờ hiện tại.');
      }

      const proposedEndTime = addMinutesToTime(cleanProposedStart, 30);
      const durCheck = validateFixedDuration30(cleanProposedStart, proposedEndTime);
      if (!durCheck.ok) throw new HttpError(400, durCheck.error!);

      if (slot.bookedCount > MAX_SLOT_CAPACITY) {
        throw new HttpError(
          400,
          `Số bệnh nhân hiện tại (${slot.bookedCount}) vượt quá sức chứa tối đa ${MAX_SLOT_CAPACITY}.`
        );
      }

      const overlap = findDoctorOverlapSlot(
        slots,
        slot.doctorId,
        proposedDate,
        cleanProposedStart,
        proposedEndTime,
        slot.id
      );
      if (overlap) {
        throw new HttpError(
          409,
          `Thời gian đề xuất (${cleanProposedStart} - ${proposedEndTime}) bị trùng với khung ${overlap.startTime} - ${overlap.endTime} của bác sĩ.`
        );
      }

      const bufViolation = findDoctorBufferViolation(
        slots,
        slot.doctorId,
        proposedDate,
        cleanProposedStart,
        proposedEndTime,
        DEFAULT_BUFFER_MINUTES,
        slot.id
      );
      if (bufViolation) {
        throw new HttpError(
          409,
          `Thời gian đề xuất vi phạm khoảng đệm ${bufViolation.requiredGap} phút với khung ${bufViolation.slot.startTime} - ${bufViolation.slot.endTime} (chỉ cách ${bufViolation.actualGap} phút).`
        );
      }

      const [docRows] = await conn.query<RowDataPacket[]>(
        `SELECT \`Họ tên\` FROM \`bác sĩ\` WHERE \`MaBacsi\` = ?`,
        [slot.doctorId]
      );
      const doctorName = String(docRows[0]?.['Họ tên'] || 'Bác sĩ');

      const [affectedRows] = await conn.query<RowDataPacket[]>(
        `SELECT \`MaLich\` FROM \`lịch hẹn\`
         WHERE \`MãKhung\` = ? AND \`MãBacsi\` = ? AND \`Trạng thái\` IN ('DA_DAT', 'DA_DEN')`,
        [parsedSlot.maKhung, parsedSlot.maBacsi]
      );

      const [reqCountRows] = await conn.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS cnt FROM \`doctor_reschedule_requests\``
      );
      const reqId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const reqCode = `YC-${String(Number(reqCountRows[0].cnt) + 1).padStart(3, '0')}`;
      const ts = nowTimestamp();
      const fmt = nowFormatted();

      await conn.query(
        `INSERT INTO \`doctor_reschedule_requests\`
         (\`id\`, \`code\`, \`doctorId\`, \`sourceMaKhung\`, \`sourceDoctorId\`, \`oldDate\`, \`oldStartTime\`, \`oldEndTime\`,
          \`roomId\`, \`proposedDate\`, \`proposedStartTime\`, \`proposedEndTime\`, \`reason\`, \`status\`, \`createdAt\`, \`updatedAt\`)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, ?)`,
        [
          reqId,
          reqCode,
          slot.doctorId,
          parsedSlot.maKhung,
          parsedSlot.maBacsi,
          slot.date,
          slot.startTime,
          slot.endTime,
          slot.roomId,
          proposedDate,
          cleanProposedStart,
          proposedEndTime,
          cleanReason,
          fmt,
          fmt,
        ]
      );

      for (const aptRow of affectedRows) {
        await conn.query(
          `INSERT INTO \`reschedule_affected_patients\` (\`requestId\`, \`appointmentId\`, \`contactStatus\`)
           VALUES (?, ?, 'NOT_CONTACTED')`,
          [reqId, aptRow['MaLich']]
        );
      }

      await conn.query(
        `INSERT INTO \`khungkham_meta\` (\`MaKhung\`, \`MãBacsi\`, \`status\`, \`bufferMinutes\`, \`pendingRescheduleRequestId\`)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE \`pendingRescheduleRequestId\` = VALUES(\`pendingRescheduleRequestId\`)`,
        [
          parsedSlot.maKhung,
          parsedSlot.maBacsi,
          slot.status,
          slot.bufferMinutes ?? DEFAULT_BUFFER_MINUTES,
          reqId,
        ]
      );

      const histBase = Date.now();
      await conn.query(
        `INSERT INTO \`reschedule_request_histories\` (\`id\`, \`requestId\`, \`timestamp\`, \`actorRole\`, \`actorName\`, \`action\`, \`detail\`)
         VALUES (?, ?, ?, 'DOCTOR', ?, 'Tạo yêu cầu đổi lịch (PENDING)', ?),
                (?, ?, ?, 'SYSTEM', 'Hệ thống MedCare', 'Tạm ngừng nhận lịch mới tại khung cũ', ?)`,
        [
          `rh-${histBase}-1`,
          reqId,
          ts,
          doctorName,
          `Đề xuất chuyển khung ${slot.date} (${slot.startTime} - ${slot.endTime}) sang ${proposedDate} (${cleanProposedStart} - ${proposedEndTime}). Lý do: ${cleanReason}.`,
          `rh-${histBase}-2`,
          reqId,
          ts,
          `Giữ nguyên ${affectedRows.length} lịch hẹn đã đặt (không tự động dời lịch bệnh nhân) và gửi thông báo tới nhân viên tiếp nhận.`,
        ]
      );

      await conn.query(
        `INSERT INTO \`notifications\` (\`id\`, \`title\`, \`message\`, \`timeLabel\`, \`isRead\`, \`tone\`, \`targetRole\`, \`targetRoute\`)
         VALUES (?, ?, ?, 'Vừa xong', 0, 'warning', 'STAFF', 'reschedule-requests')`,
        [
          `noti-${histBase}`,
          `Đề xuất đổi lịch mới từ ${doctorName} (${reqCode})`,
          `Xin chuyển khung ${slot.startTime} - ${slot.endTime} (${slot.date}) sang ${cleanProposedStart} - ${proposedEndTime} (${proposedDate}). Có ${affectedRows.length} bệnh nhân cần liên hệ.`,
        ]
      );

      return reqId;
    });

    const pool = getPool();
    const [requests, slots] = await Promise.all([
      fetchRescheduleRequests(pool, user.role === 'DOCTOR' ? user.profileId : undefined),
      fetchSlots(pool),
    ]);
    const request = requests.find((r) => r.id === createdId);
    res.status(201).json({ ok: true, request, requests, slots });
  })
);

// Tao hoac xu ly moi lich hen kham qua endpoint POST /staff/reschedule-requests/:id/patients/:appointmentId/note.
rescheduleRouter.post(
  '/staff/reschedule-requests/:id/patients/:appointmentId/note',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const { id: requestId, appointmentId } = req.params;
    const { note } = req.body as { note?: string };
    const cleanNote = String(note || '').trim();
    if (!cleanNote) throw new HttpError(400, 'Vui lòng nhập nội dung ghi chú liên hệ.');

    await withTransaction(async (conn) => {
      const [rows] = await conn.query<RowDataPacket[]>(
        `SELECT rap.*, nd.\`Họ tên\` AS patientName, nd.\`SĐT\` AS patientPhone
         FROM \`reschedule_affected_patients\` rap
         JOIN \`lịch hẹn\` l ON l.\`MaLich\` = rap.\`appointmentId\`
         JOIN \`người đặt lịch\` nd ON nd.\`MaND\` = l.\`MãNDL\`
         WHERE rap.\`requestId\` = ? AND rap.\`appointmentId\` = ?`,
        [requestId, appointmentId]
      );
      if (rows.length === 0) {
        throw new HttpError(404, 'Không tìm thấy bệnh nhân trong danh sách yêu cầu.');
      }

      const fmt = nowFormatted();
      const ts = nowTimestamp();
      await conn.query(
        `UPDATE \`reschedule_affected_patients\`
         SET \`contactNote\` = ?, \`updatedAt\` = ?, \`updatedBy\` = ?
         WHERE \`requestId\` = ? AND \`appointmentId\` = ?`,
        [cleanNote, fmt, user.fullName, requestId, appointmentId]
      );
      await conn.query(
        `UPDATE \`doctor_reschedule_requests\` SET \`updatedAt\` = ? WHERE \`id\` = ?`,
        [fmt, requestId]
      );
      await conn.query(
        `INSERT INTO \`reschedule_request_histories\` (\`id\`, \`requestId\`, \`timestamp\`, \`actorRole\`, \`actorName\`, \`action\`, \`detail\`)
         VALUES (?, ?, ?, 'STAFF', ?, ?, ?)`,
        [
          `rh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          requestId,
          ts,
          user.fullName,
          `Ghi chú liên hệ BN ${rows[0].patientName}`,
          `SĐT ${rows[0].patientPhone}: ${cleanNote}`,
        ]
      );
    });

    const requests = await fetchRescheduleRequests(getPool());
    res.json({ ok: true, requests });
  })
);

// Thay doi mot phan lich hen kham qua endpoint PATCH /staff/reschedule-requests/:id/patients/:appointmentId.
rescheduleRouter.patch(
  '/staff/reschedule-requests/:id/patients/:appointmentId',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const { id: requestId, appointmentId } = req.params;
    const { decision, targetSlotId, note } = req.body as {
      decision?: 'AGREED_MOVE' | 'DECLINED_OTHER_SLOT' | 'CANCEL_REQUESTED';
      targetSlotId?: string;
      note?: string;
    };

    if (
      !decision ||
      !['AGREED_MOVE', 'DECLINED_OTHER_SLOT', 'CANCEL_REQUESTED'].includes(decision)
    ) {
      throw new HttpError(400, 'Quyết định xử lý bệnh nhân không hợp lệ.');
    }

    await withTransaction(async (conn) => {
      const [reqRows] = await conn.query<RowDataPacket[]>(
        `SELECT * FROM \`doctor_reschedule_requests\` WHERE \`id\` = ? FOR UPDATE`,
        [requestId]
      );
      if (reqRows.length === 0) throw new HttpError(404, 'Không tìm thấy yêu cầu đổi lịch.');
      const drr = reqRows[0];
      if (drr.status !== 'PENDING') {
        throw new HttpError(400, 'Yêu cầu này đã kết thúc xử lý.');
      }

      const [patRows] = await conn.query<RowDataPacket[]>(
        `SELECT * FROM \`reschedule_affected_patients\`
         WHERE \`requestId\` = ? AND \`appointmentId\` = ? FOR UPDATE`,
        [requestId, appointmentId]
      );
      if (patRows.length === 0) {
        throw new HttpError(404, 'Không tìm thấy thông tin bệnh nhân bị ảnh hưởng.');
      }
      if (patRows[0].contactStatus !== 'NOT_CONTACTED') {
        throw new HttpError(400, 'Bệnh nhân này đã được ghi nhận kết quả xử lý trước đó.');
      }

      const [aptRows] = await conn.query<RowDataPacket[]>(
        `SELECT l.*, nd.\`Họ tên\` AS patientName, nd.\`SĐT\` AS patientPhone
         FROM \`lịch hẹn\` l
         JOIN \`người đặt lịch\` nd ON nd.\`MaND\` = l.\`MãNDL\`
         WHERE l.\`MaLich\` = ? FOR UPDATE`,
        [appointmentId]
      );
      if (aptRows.length === 0) throw new HttpError(404, 'Không tìm thấy hồ sơ lịch hẹn.');
      const apt = aptRows[0];

      const sourceSlotId = encodeSlotId(String(drr.sourceMaKhung), String(drr.sourceDoctorId));
      const allSlots = await fetchSlots(conn);
      const ts = nowTimestamp();
      const fmt = nowFormatted();
      const cleanNote = String(note || '').trim();

      let resolvedSlotId: string | null = null;
      let resolvedSlotSummary = '';
      let historyAction = '';
      let historyDetail = '';

      if (decision === 'AGREED_MOVE') {
        if (isPastDateTime(String(drr.proposedDate), String(drr.proposedStartTime))) {
          throw new HttpError(
            400,
            'Khung giờ đề xuất đã ở thời điểm quá khứ, không thể chuyển lịch.'
          );
        }

        let proposedSlot = allSlots.find(
          (s) =>
            s.id !== sourceSlotId &&
            s.doctorId === String(drr.doctorId) &&
            s.date === String(drr.proposedDate) &&
            s.startTime === String(drr.proposedStartTime) &&
            s.endTime === String(drr.proposedEndTime)
        );

        let targetMaKhung: string;
        const targetDoctorId = String(drr.doctorId);

        if (proposedSlot) {
          if (proposedSlot.status !== 'OPEN' || proposedSlot.pendingRescheduleRequestId) {
            throw new HttpError(400, 'Khung giờ đề xuất hiện không mở tiếp nhận.');
          }
          if (proposedSlot.bookedCount >= proposedSlot.capacity) {
            throw new HttpError(
              400,
              `Khung giờ đề xuất đã đầy (${proposedSlot.bookedCount}/${proposedSlot.capacity}), không thể chuyển thêm bệnh nhân.`
            );
          }
          const decoded = decodeSlotId(proposedSlot.id)!;
          targetMaKhung = decoded.maKhung;
        } else {
          const overlap = findDoctorOverlapSlot(
            allSlots,
            targetDoctorId,
            String(drr.proposedDate),
            String(drr.proposedStartTime),
            String(drr.proposedEndTime),
            sourceSlotId
          );
          if (overlap) {
            throw new HttpError(
              409,
              `Khung đề xuất trùng giờ với khung ${overlap.startTime} - ${overlap.endTime} của bác sĩ.`
            );
          }
          const buf = findDoctorBufferViolation(
            allSlots,
            targetDoctorId,
            String(drr.proposedDate),
            String(drr.proposedStartTime),
            String(drr.proposedEndTime),
            DEFAULT_BUFFER_MINUTES,
            sourceSlotId
          );
          if (buf) {
            throw new HttpError(
              409,
              `Khung đề xuất vi phạm thời gian đệm ${buf.requiredGap} phút với khung ${buf.slot.startTime} - ${buf.slot.endTime}.`
            );
          }

          const [kRows] = await conn.query<RowDataPacket[]>(
            `SELECT \`MaKhung\` FROM \`khung khám\` WHERE \`MãBacsi\` = ? FOR UPDATE`,
            [targetDoctorId]
          );
          targetMaKhung = computeNextPrefixedCode(
            kRows.map((r) => String(r['MaKhung'])),
            'K',
            2,
            10
          );

          await conn.query(
            `INSERT INTO \`khung khám\` (\`MaKhung\`, \`MãBacsi\`, \`Ngày khám\`, \`Giờ bắt đầu\`, \`Giờ kết thúc\`, \`Số lượt nhận\`, \`MãNV\`)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
              targetMaKhung,
              targetDoctorId,
              String(drr.proposedDate),
              `${drr.proposedStartTime}:00`,
              `${drr.proposedEndTime}:00`,
              DEFAULT_SLOT_CAPACITY,
              user.profileId,
            ]
          );
          await conn.query(
            `INSERT INTO \`khungkham_meta\` (\`MaKhung\`, \`MãBacsi\`, \`status\`, \`bufferMinutes\`)
             VALUES (?, ?, 'OPEN', ?)`,
            [targetMaKhung, targetDoctorId, DEFAULT_BUFFER_MINUTES]
          );
        }

        // Check patient overlap at proposed time
        const [patOther] = await conn.query<RowDataPacket[]>(
          `SELECT l.\`MaLich\`, k.\`Giờ bắt đầu\`, k.\`Giờ kết thúc\`
           FROM \`lịch hẹn\` l
           JOIN \`khung khám\` k ON k.\`MaKhung\` = l.\`MãKhung\` AND k.\`MãBacsi\` = l.\`MãBacsi\`
           WHERE l.\`MaLich\` <> ? AND l.\`MãNDL\` = ? AND l.\`Trạng thái\` IN ('DA_DAT', 'DA_DEN') AND k.\`Ngày khám\` = ?`,
          [appointmentId, apt['MãNDL'], String(drr.proposedDate)]
        );
        for (const ex of patOther) {
          const exS = normalizeHHMM(String(ex['Giờ bắt đầu']));
          const exE = normalizeHHMM(String(ex['Giờ kết thúc']));
          if (timesOverlap(exS, exE, String(drr.proposedStartTime), String(drr.proposedEndTime))) {
            throw new HttpError(
              409,
              `Bệnh nhân ${apt.patientName} đã có lịch hẹn ${ex['MaLich']} trùng vào giờ đề xuất (${exS} - ${exE}).`
            );
          }
        }

        await conn.query(
          `UPDATE \`lịch hẹn\` SET \`MãKhung\` = ?, \`MãBacsi\` = ? WHERE \`MaLich\` = ?`,
          [targetMaKhung, targetDoctorId, appointmentId]
        );
        await conn.query(
          `INSERT INTO \`lichhen_audit_trail\` (\`id\`, \`MaLich\`, \`timestamp\`, \`actor\`, \`action\`, \`detail\`, \`tone\`)
           VALUES (?, ?, ?, ?, ?, ?, 'warning')`,
          [
            `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            appointmentId,
            ts,
            `${user.fullName} (Nhân viên điều phối)`,
            `Chuyển lịch theo đề xuất BS (${drr.code})`,
            `Đã liên hệ BN (${apt.patientPhone}) đồng ý chuyển từ ${drr.oldStartTime}-${drr.oldEndTime} (${drr.oldDate}) sang ${drr.proposedStartTime}-${drr.proposedEndTime} (${drr.proposedDate}).${cleanNote ? ` Ghi chú: ${cleanNote}` : ''}`,
          ]
        );

        resolvedSlotId = encodeSlotId(targetMaKhung, targetDoctorId);
        resolvedSlotSummary = `${drr.proposedDate} • ${drr.proposedStartTime} - ${drr.proposedEndTime}`;
        historyAction = `BN ${apt.patientName} đồng ý chuyển sang khung đề xuất`;
        historyDetail = `Đã chuyển lịch ${appointmentId} (SĐT ${apt.patientPhone}) sang ${resolvedSlotSummary}.${cleanNote ? ` Ghi chú: ${cleanNote}` : ''}`;
      } else if (decision === 'DECLINED_OTHER_SLOT') {
        if (!targetSlotId) {
          throw new HttpError(400, 'Vui lòng chọn một khung giờ thay thế khác còn chỗ.');
        }
        const parsedAlt = decodeSlotId(targetSlotId);
        if (!parsedAlt) throw new HttpError(400, 'Mã khung thay thế không hợp lệ.');
        if (targetSlotId === sourceSlotId) {
          throw new HttpError(400, 'Không thể chọn lại khung giờ cũ đang đề xuất đổi.');
        }

        const altSlot = allSlots.find((s) => s.id === targetSlotId);
        if (!altSlot) throw new HttpError(404, 'Không tìm thấy khung giờ thay thế đã chọn.');
        if (isPastDateTime(altSlot.date, altSlot.startTime)) {
          throw new HttpError(400, 'Không thể chuyển sang khung giờ đã qua.');
        }
        if (altSlot.status !== 'OPEN' || altSlot.pendingRescheduleRequestId) {
          throw new HttpError(400, 'Khung giờ thay thế hiện không mở tiếp nhận.');
        }
        if (altSlot.bookedCount >= altSlot.capacity) {
          throw new HttpError(
            400,
            `Khung giờ ${altSlot.startTime} - ${altSlot.endTime} đã đủ ${altSlot.capacity} bệnh nhân (ĐÃ ĐẦY).`
          );
        }

        const [patOther] = await conn.query<RowDataPacket[]>(
          `SELECT l.\`MaLich\`, k.\`Giờ bắt đầu\`, k.\`Giờ kết thúc\`
           FROM \`lịch hẹn\` l
           JOIN \`khung khám\` k ON k.\`MaKhung\` = l.\`MãKhung\` AND k.\`MãBacsi\` = l.\`MãBacsi\`
           WHERE l.\`MaLich\` <> ? AND l.\`MãNDL\` = ? AND l.\`Trạng thái\` IN ('DA_DAT', 'DA_DEN') AND k.\`Ngày khám\` = ?`,
          [appointmentId, apt['MãNDL'], altSlot.date]
        );
        for (const ex of patOther) {
          const exS = normalizeHHMM(String(ex['Giờ bắt đầu']));
          const exE = normalizeHHMM(String(ex['Giờ kết thúc']));
          if (timesOverlap(exS, exE, altSlot.startTime, altSlot.endTime)) {
            throw new HttpError(
              409,
              `Bệnh nhân ${apt.patientName} đã có lịch hẹn ${ex['MaLich']} trùng vào khung thay thế này.`
            );
          }
        }

        const [altDocRows] = await conn.query<RowDataPacket[]>(
          `SELECT \`Họ tên\` FROM \`bác sĩ\` WHERE \`MaBacsi\` = ?`,
          [altSlot.doctorId]
        );
        const altDocName = String(altDocRows[0]?.['Họ tên'] || 'Bác sĩ');

        await conn.query(
          `UPDATE \`lịch hẹn\` SET \`MãKhung\` = ?, \`MãBacsi\` = ? WHERE \`MaLich\` = ?`,
          [parsedAlt.maKhung, parsedAlt.maBacsi, appointmentId]
        );
        await conn.query(
          `INSERT INTO \`lichhen_audit_trail\` (\`id\`, \`MaLich\`, \`timestamp\`, \`actor\`, \`action\`, \`detail\`, \`tone\`)
           VALUES (?, ?, ?, ?, ?, ?, 'warning')`,
          [
            `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            appointmentId,
            ts,
            `${user.fullName} (Nhân viên điều phối)`,
            `Chuyển khung thay thế (${drr.code})`,
            `BN không thuận tiện khung đề xuất; đã thống nhất chuyển ${appointmentId} sang ${altSlot.startTime}-${altSlot.endTime} (${altSlot.date}) với ${altDocName}.${cleanNote ? ` Ghi chú: ${cleanNote}` : ''}`,
          ]
        );

        resolvedSlotId = altSlot.id;
        resolvedSlotSummary = `${altSlot.date} • ${altSlot.startTime} - ${altSlot.endTime} (${altSlot.doctorId})`;
        historyAction = `BN ${apt.patientName} chuyển sang khung thay thế khác`;
        historyDetail = `Chuyển ${appointmentId} (SĐT ${apt.patientPhone}) sang ${resolvedSlotSummary}.${cleanNote ? ` Ghi chú: ${cleanNote}` : ''}`;
      } else {
        // CANCEL_REQUESTED
        const cancelDesc = cleanNote
          ? `Hủy theo yêu cầu bệnh nhân khi đổi lịch (${drr.code}): ${cleanNote}`
          : `Bệnh nhân không sắp xếp được lịch mới sau đề xuất đổi giờ (${drr.code})`;

        await conn.query(
          `UPDATE \`lịch hẹn\`
           SET \`Trạng thái\` = 'DA_HUY',
               \`queueNumber\` = NULL,
               \`MãNV\` = NULL,
               \`Thời gian đến khám\` = NULL,
               \`Thời gian hoàn thành\` = NULL,
               \`Thời gian huỷ\` = GREATEST(NOW(), \`Ngày đặt\`)
           WHERE \`MaLich\` = ?`,
          [appointmentId]
        );
        await conn.query(
          `UPDATE \`lịch hẹn\` SET \`cancelReason\` = ? WHERE \`MaLich\` = ?`,
          [cancelDesc, appointmentId]
        );
        await conn.query(
          `INSERT INTO \`lichhen_audit_trail\` (\`id\`, \`MaLich\`, \`timestamp\`, \`actor\`, \`action\`, \`detail\`, \`tone\`)
           VALUES (?, ?, ?, ?, 'Hủy lịch theo yêu cầu bệnh nhân (CANCELLED)', ?, 'error')`,
          [
            `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            appointmentId,
            ts,
            `${user.fullName} (Nhân viên điều phối)`,
            `${cancelDesc}. Hoàn trả 1 chỗ về khung gốc.`,
          ]
        );

        resolvedSlotSummary = 'Đã hủy lịch theo yêu cầu';
        historyAction = `BN ${apt.patientName} yêu cầu hủy lịch`;
        historyDetail = `Đã hủy lịch ${appointmentId} (SĐT ${apt.patientPhone}) và cập nhật lại chỗ trống.${cleanNote ? ` Ghi chú: ${cleanNote}` : ''}`;
      }

      await conn.query(
        `UPDATE \`reschedule_affected_patients\`
         SET \`contactStatus\` = ?,
             \`contactNote\` = COALESCE(?, \`contactNote\`),
             \`resolvedSlotId\` = ?,
             \`resolvedSlotSummary\` = ?,
             \`updatedAt\` = ?,
             \`updatedBy\` = ?
         WHERE \`requestId\` = ? AND \`appointmentId\` = ?`,
        [
          decision,
          cleanNote || null,
          resolvedSlotId,
          resolvedSlotSummary,
          fmt,
          user.fullName,
          requestId,
          appointmentId,
        ]
      );

      const hStamp = Date.now();
      await conn.query(
        `INSERT INTO \`reschedule_request_histories\` (\`id\`, \`requestId\`, \`timestamp\`, \`actorRole\`, \`actorName\`, \`action\`, \`detail\`)
         VALUES (?, ?, ?, 'STAFF', ?, ?, ?)`,
        [`rh-${hStamp}`, requestId, ts, user.fullName, historyAction, historyDetail]
      );

      const [remRows] = await conn.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS cnt FROM \`reschedule_affected_patients\`
         WHERE \`requestId\` = ? AND \`contactStatus\` = 'NOT_CONTACTED'`,
        [requestId]
      );
      const allResolved = Number(remRows[0].cnt) === 0;

      if (allResolved) {
        await conn.query(
          `UPDATE \`doctor_reschedule_requests\` SET \`status\` = 'COMPLETED', \`updatedAt\` = ? WHERE \`id\` = ?`,
          [fmt, requestId]
        );

        const [remainApts] = await conn.query<RowDataPacket[]>(
          `SELECT COUNT(*) AS cnt FROM \`lịch hẹn\`
           WHERE \`MãKhung\` = ? AND \`MãBacsi\` = ? AND \`Trạng thái\` <> 'DA_HUY'`,
          [drr.sourceMaKhung, drr.sourceDoctorId]
        );
        await conn.query(
          `UPDATE \`khungkham_meta\`
           SET \`pendingRescheduleRequestId\` = NULL,
               \`status\` = IF(? = 0, 'CLOSED', \`status\`)
           WHERE \`MaKhung\` = ? AND \`MãBacsi\` = ?`,
          [Number(remainApts[0].cnt), drr.sourceMaKhung, drr.sourceDoctorId]
        );

        await conn.query(
          `INSERT INTO \`reschedule_request_histories\` (\`id\`, \`requestId\`, \`timestamp\`, \`actorRole\`, \`actorName\`, \`action\`, \`detail\`)
           VALUES (?, ?, ?, 'SYSTEM', 'Hệ thống MedCare', 'Hoàn tất yêu cầu đổi lịch (COMPLETED)', ?)`,
          [
            `rh-${hStamp}-done`,
            requestId,
            ts,
            'Toàn bộ bệnh nhân bị ảnh hưởng đã được liên hệ và xử lý xong. Khung cũ đã đóng và gỡ trạng thái chờ.',
          ]
        );

        await conn.query(
          `INSERT INTO \`notifications\` (\`id\`, \`title\`, \`message\`, \`timeLabel\`, \`isRead\`, \`tone\`, \`targetRole\`, \`targetDoctorId\`, \`targetRoute\`)
           VALUES (?, ?, ?, 'Vừa xong', 0, 'success', 'DOCTOR', ?, 'doctor-requests')`,
          [
            `noti-${hStamp}`,
            `Hoàn tất yêu cầu đổi lịch ${drr.code}`,
            `Nhân viên ${user.fullName} đã xử lý xong toàn bộ bệnh nhân cho đề xuất chuyển sang ${drr.proposedStartTime} - ${drr.proposedEndTime} (${drr.proposedDate}).`,
            drr.doctorId,
          ]
        );
      } else {
        await conn.query(
          `UPDATE \`doctor_reschedule_requests\` SET \`updatedAt\` = ? WHERE \`id\` = ?`,
          [fmt, requestId]
        );
      }
    });

    const pool = getPool();
    const [requests, appointments, slots] = await Promise.all([
      fetchRescheduleRequests(pool),
      fetchAppointments(pool),
      fetchSlots(pool),
    ]);
    res.json({ ok: true, requests, appointments, slots });
  })
);

// Tao hoac xu ly moi yeu cau doi lich qua endpoint POST /staff/reschedule-requests/:id/complete.
rescheduleRouter.post(
  '/staff/reschedule-requests/:id/complete',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const requestId = req.params.id;

    await withTransaction(async (conn) => {
      const [reqRows] = await conn.query<RowDataPacket[]>(
        `SELECT * FROM \`doctor_reschedule_requests\` WHERE \`id\` = ? FOR UPDATE`,
        [requestId]
      );
      if (reqRows.length === 0) throw new HttpError(404, 'Không tìm thấy yêu cầu.');
      const drr = reqRows[0];
      if (drr.status !== 'PENDING') {
        throw new HttpError(400, 'Yêu cầu không ở trạng thái PENDING.');
      }

      const [remRows] = await conn.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS cnt FROM \`reschedule_affected_patients\`
         WHERE \`requestId\` = ? AND \`contactStatus\` = 'NOT_CONTACTED'`,
        [requestId]
      );
      if (Number(remRows[0].cnt) > 0) {
        throw new HttpError(400, 'Vẫn còn bệnh nhân chưa được liên hệ xử lý.');
      }

      if (isPastDateTime(String(drr.proposedDate), String(drr.proposedStartTime))) {
        throw new HttpError(400, 'Thời gian đề xuất đã qua, vui lòng từ chối yêu cầu này.');
      }

      const sourceSlotId = encodeSlotId(String(drr.sourceMaKhung), String(drr.sourceDoctorId));
      const allSlots = await fetchSlots(conn);

      const existingProposed = allSlots.find(
        (s) =>
          s.id !== sourceSlotId &&
          s.doctorId === String(drr.doctorId) &&
          s.date === String(drr.proposedDate) &&
          s.startTime === String(drr.proposedStartTime) &&
          s.endTime === String(drr.proposedEndTime)
      );

      if (!existingProposed) {
        const overlap = findDoctorOverlapSlot(
          allSlots,
          String(drr.doctorId),
          String(drr.proposedDate),
          String(drr.proposedStartTime),
          String(drr.proposedEndTime),
          sourceSlotId
        );
        if (overlap) {
          throw new HttpError(
            409,
            `Khung đề xuất trùng với khung ${overlap.startTime} - ${overlap.endTime}.`
          );
        }
        const buf = findDoctorBufferViolation(
          allSlots,
          String(drr.doctorId),
          String(drr.proposedDate),
          String(drr.proposedStartTime),
          String(drr.proposedEndTime),
          DEFAULT_BUFFER_MINUTES,
          sourceSlotId
        );
        if (buf) {
          throw new HttpError(
            409,
            `Vi phạm thời gian đệm ${buf.requiredGap} phút với khung ${buf.slot.startTime} - ${buf.slot.endTime}.`
          );
        }

        const [kRows] = await conn.query<RowDataPacket[]>(
          `SELECT \`MaKhung\` FROM \`khung khám\` WHERE \`MãBacsi\` = ? FOR UPDATE`,
          [drr.doctorId]
        );
        const newMaKhung = computeNextPrefixedCode(
          kRows.map((r) => String(r['MaKhung'])),
          'K',
          2,
          10
        );
        const staffMaNV = user.profileId || (await getDefaultStaffMaNV(conn));

        await conn.query(
          `INSERT INTO \`khung khám\` (\`MaKhung\`, \`MãBacsi\`, \`Ngày khám\`, \`Giờ bắt đầu\`, \`Giờ kết thúc\`, \`Số lượt nhận\`, \`MãNV\`)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            newMaKhung,
            drr.doctorId,
            String(drr.proposedDate),
            `${drr.proposedStartTime}:00`,
            `${drr.proposedEndTime}:00`,
            DEFAULT_SLOT_CAPACITY,
            staffMaNV,
          ]
        );
        await conn.query(
          `INSERT INTO \`khungkham_meta\` (\`MaKhung\`, \`MãBacsi\`, \`status\`, \`bufferMinutes\`)
           VALUES (?, ?, 'OPEN', ?)`,
          [newMaKhung, drr.doctorId, DEFAULT_BUFFER_MINUTES]
        );
      }

      await conn.query(
        `UPDATE \`khungkham_meta\`
         SET \`pendingRescheduleRequestId\` = NULL, \`status\` = 'CLOSED'
         WHERE \`MaKhung\` = ? AND \`MãBacsi\` = ?`,
        [drr.sourceMaKhung, drr.sourceDoctorId]
      );

      const fmt = nowFormatted();
      const ts = nowTimestamp();
      await conn.query(
        `UPDATE \`doctor_reschedule_requests\` SET \`status\` = 'COMPLETED', \`updatedAt\` = ? WHERE \`id\` = ?`,
        [fmt, requestId]
      );

      await conn.query(
        `INSERT INTO \`reschedule_request_histories\` (\`id\`, \`requestId\`, \`timestamp\`, \`actorRole\`, \`actorName\`, \`action\`, \`detail\`)
         VALUES (?, ?, ?, 'STAFF', ?, 'Phê duyệt & Hoàn tất đổi lịch (COMPLETED)', ?)`,
        [
          `rh-${Date.now()}`,
          requestId,
          ts,
          user.fullName,
          `Đã đóng khung cũ và mở khung mới ${drr.proposedDate} (${drr.proposedStartTime} - ${drr.proposedEndTime}).`,
        ]
      );

      await conn.query(
        `INSERT INTO \`notifications\` (\`id\`, \`title\`, \`message\`, \`timeLabel\`, \`isRead\`, \`tone\`, \`targetRole\`, \`targetDoctorId\`, \`targetRoute\`)
         VALUES (?, ?, ?, 'Vừa xong', 0, 'success', 'DOCTOR', ?, 'doctor-requests')`,
        [
          `noti-${Date.now()}`,
          `Yêu cầu đổi lịch ${drr.code} đã hoàn tất`,
          `Lịch khám mới ${drr.proposedStartTime} - ${drr.proposedEndTime} (${drr.proposedDate}) đã được áp dụng.`,
          drr.doctorId,
        ]
      );
    });

    const pool = getPool();
    const [requests, slots] = await Promise.all([
      fetchRescheduleRequests(pool),
      fetchSlots(pool),
    ]);
    res.json({ ok: true, requests, slots });
  })
);

// Tao hoac xu ly moi yeu cau doi lich qua endpoint POST /staff/reschedule-requests/:id/reject.
rescheduleRouter.post(
  '/staff/reschedule-requests/:id/reject',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const requestId = req.params.id;
    const { rejectionReason } = req.body as { rejectionReason?: string };
    const cleanReason = String(rejectionReason || '').trim();
    if (!cleanReason) {
      throw new HttpError(400, 'Vui lòng nhập lý do từ chối yêu cầu đổi lịch.');
    }

    await withTransaction(async (conn) => {
      const [reqRows] = await conn.query<RowDataPacket[]>(
        `SELECT * FROM \`doctor_reschedule_requests\` WHERE \`id\` = ? FOR UPDATE`,
        [requestId]
      );
      if (reqRows.length === 0) throw new HttpError(404, 'Không tìm thấy yêu cầu.');
      const drr = reqRows[0];
      if (drr.status !== 'PENDING') {
        throw new HttpError(400, 'Chỉ có thể từ chối yêu cầu đang ở trạng thái PENDING.');
      }

      const [handledRows] = await conn.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS cnt FROM \`reschedule_affected_patients\`
         WHERE \`requestId\` = ? AND \`contactStatus\` <> 'NOT_CONTACTED'`,
        [requestId]
      );
      if (Number(handledRows[0].cnt) > 0) {
        throw new HttpError(
          400,
          'Đã có bệnh nhân được chuyển/hủy trong yêu cầu này nên không thể từ chối toàn bộ yêu cầu.'
        );
      }

      await conn.query(
        `UPDATE \`khungkham_meta\` SET \`pendingRescheduleRequestId\` = NULL
         WHERE \`MaKhung\` = ? AND \`MãBacsi\` = ?`,
        [drr.sourceMaKhung, drr.sourceDoctorId]
      );

      const fmt = nowFormatted();
      const ts = nowTimestamp();
      await conn.query(
        `UPDATE \`doctor_reschedule_requests\`
         SET \`status\` = 'REJECTED', \`rejectionReason\` = ?, \`updatedAt\` = ?
         WHERE \`id\` = ?`,
        [cleanReason, fmt, requestId]
      );

      await conn.query(
        `INSERT INTO \`reschedule_request_histories\` (\`id\`, \`requestId\`, \`timestamp\`, \`actorRole\`, \`actorName\`, \`action\`, \`detail\`)
         VALUES (?, ?, ?, 'STAFF', ?, 'Từ chối yêu cầu đổi lịch (REJECTED)', ?)`,
        [
          `rh-${Date.now()}`,
          requestId,
          ts,
          user.fullName,
          `Lý do: ${cleanReason}. Hệ thống giữ nguyên các lịch đã đặt và mở lại tiếp nhận cho khung cũ.`,
        ]
      );

      await conn.query(
        `INSERT INTO \`notifications\` (\`id\`, \`title\`, \`message\`, \`timeLabel\`, \`isRead\`, \`tone\`, \`targetRole\`, \`targetDoctorId\`, \`targetRoute\`)
         VALUES (?, ?, ?, 'Vừa xong', 0, 'warning', 'DOCTOR', ?, 'doctor-requests')`,
        [
          `noti-${Date.now()}`,
          `Yêu cầu đổi lịch ${drr.code} bị từ chối`,
          `Lý do từ ${user.fullName}: ${cleanReason}`,
          drr.doctorId,
        ]
      );
    });

    const pool = getPool();
    const [requests, slots] = await Promise.all([
      fetchRescheduleRequests(pool),
      fetchSlots(pool),
    ]);
    res.json({ ok: true, requests, slots });
  })
);
