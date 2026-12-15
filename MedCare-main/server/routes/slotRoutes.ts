import { Router } from 'express';
import { RowDataPacket } from 'mysql2/promise';
import type { BufferOptionMinutes, SlotStatus } from '../../src/types/clinic.js';
import { getPool, withTransaction } from '../config/db.js';
import { asyncHandler, HttpError, requireAuth, requireRole } from '../middleware/auth.js';
import { fetchSlots } from '../services/clinicDataService.js';
import {
  addMinutesToTime,
  buildAutoSlotsPreview,
  computeNextPrefixedCode,
  decodeSlotId,
  DEFAULT_BUFFER_MINUTES,
  DEFAULT_SLOT_CAPACITY,
  encodeSlotId,
  findDoctorBufferViolation,
  findDoctorOverlapSlot,
  isPastDateTime,
  normalizeHHMM,
  validateCapacityBound,
  validateFixedDuration30,
} from '../utils/scheduleRules.js';

export const slotRouter = Router();

// Doc du lieu khung gio kham qua endpoint GET /slots.
slotRouter.get(
  '/slots',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { doctorId, date } = req.query as { doctorId?: string; date?: string };
    let slots = await fetchSlots(getPool());
    if (doctorId) slots = slots.filter((s) => s.doctorId === doctorId);
    if (date) slots = slots.filter((s) => s.date === date);
    res.json({ ok: true, slots });
  })
);

// Tao hoac xu ly moi khung gio kham qua endpoint POST /slots.
slotRouter.post(
  '/slots',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const { doctorId, date, startTime, endTime, capacity, bufferMinutes } = req.body as {
      doctorId?: string;
      date?: string;
      startTime?: string;
      endTime?: string;
      capacity?: number;
      bufferMinutes?: BufferOptionMinutes;
    };

    if (!doctorId || !date || !startTime) {
      throw new HttpError(400, 'Vui lòng chọn bác sĩ, ngày khám và giờ bắt đầu.');
    }

    const cleanStart = normalizeHHMM(startTime);
    const cleanEnd = endTime ? normalizeHHMM(endTime) : addMinutesToTime(cleanStart, 30);
    const cap = capacity ?? DEFAULT_SLOT_CAPACITY;
    const buf = bufferMinutes ?? DEFAULT_BUFFER_MINUTES;

    if (isPastDateTime(date, cleanStart)) {
      throw new HttpError(400, 'Không thể tạo khung khám vào thời điểm đã qua so với hiện tại.');
    }

    const durCheck = validateFixedDuration30(cleanStart, cleanEnd);
    if (!durCheck.ok) throw new HttpError(400, durCheck.error!);

    const capCheck = validateCapacityBound(cap, 0);
    if (!capCheck.ok) throw new HttpError(400, capCheck.error!);

    const createdId = await withTransaction(async (conn) => {
      const [docRows] = await conn.query<RowDataPacket[]>(
        `SELECT \`MaBacsi\`, \`Họ tên\` FROM \`bác sĩ\` WHERE \`MaBacsi\` = ?`,
        [doctorId]
      );
      if (docRows.length === 0) {
        throw new HttpError(404, 'Không tìm thấy bác sĩ phụ trách.');
      }

      const existingSlots = await fetchSlots(conn);
      const conflict = findDoctorOverlapSlot(existingSlots, doctorId, date, cleanStart, cleanEnd);
      if (conflict) {
        throw new HttpError(
          409,
          `Phát hiện trùng lịch! ${docRows[0]['Họ tên']} (${doctorId}) đã có khung ${conflict.startTime} - ${conflict.endTime} ngày ${date}.`
        );
      }

      const bufViolation = findDoctorBufferViolation(
        existingSlots,
        doctorId,
        date,
        cleanStart,
        cleanEnd,
        buf
      );
      if (bufViolation) {
        throw new HttpError(
          409,
          `Vi phạm thời gian đệm ${bufViolation.requiredGap} phút! Khung mới cách khung ${bufViolation.slot.startTime} - ${bufViolation.slot.endTime} chỉ ${bufViolation.actualGap} phút.`
        );
      }

      const [khungRows] = await conn.query<RowDataPacket[]>(
        `SELECT \`MaKhung\` FROM \`khung khám\` WHERE \`MãBacsi\` = ? FOR UPDATE`,
        [doctorId]
      );
      const nextMaKhung = computeNextPrefixedCode(
        khungRows.map((r) => String(r['MaKhung'])),
        'K',
        2,
        10
      );

      await conn.query(
        `INSERT INTO \`khung khám\` (\`MaKhung\`, \`MãBacsi\`, \`Ngày khám\`, \`Giờ bắt đầu\`, \`Giờ kết thúc\`, \`Số lượt nhận\`, \`MãNV\`)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [nextMaKhung, doctorId, date, `${cleanStart}:00`, `${cleanEnd}:00`, cap, req.user!.profileId]
      );

      await conn.query(
        `INSERT INTO \`khungkham_meta\` (\`MaKhung\`, \`MãBacsi\`, \`status\`, \`bufferMinutes\`)
         VALUES (?, ?, 'OPEN', ?)`,
        [nextMaKhung, doctorId, buf]
      );

      return encodeSlotId(nextMaKhung, doctorId);
    });

    const slots = await fetchSlots(getPool());
    res.status(201).json({ ok: true, slotId: createdId, slots });
  })
);

// Cap nhat khung gio kham qua endpoint PUT /slots/:slotId.
slotRouter.put(
  '/slots/:slotId',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const parsed = decodeSlotId(req.params.slotId);
    if (!parsed) throw new HttpError(400, 'Mã khung khám không hợp lệ.');

    const { doctorId, date, startTime, endTime, capacity, status } = req.body as {
      doctorId?: string;
      date?: string;
      startTime?: string;
      endTime?: string;
      capacity: number;
      status?: SlotStatus;
    };

    await withTransaction(async (conn) => {
      const slots = await fetchSlots(conn);
      const existing = slots.find((s) => s.id === req.params.slotId);
      if (!existing) throw new HttpError(404, 'Không tìm thấy khung khám.');

      const hasBooked = existing.bookedCount > 0;
      const triesCoreEdit =
        (doctorId && doctorId !== existing.doctorId) ||
        (date && date !== existing.date) ||
        (startTime && normalizeHHMM(startTime) !== existing.startTime) ||
        (endTime && normalizeHHMM(endTime) !== existing.endTime);

      if (hasBooked && triesCoreEdit) {
        throw new HttpError(
          400,
          'Khung khám đã có bệnh nhân đặt, không được sửa trực tiếp Bác sĩ, Ngày hoặc Giờ. Vui lòng thực hiện qua quy trình Bác sĩ yêu cầu đổi lịch.'
        );
      }

      const nextDoctorId = hasBooked ? existing.doctorId : doctorId ?? existing.doctorId;
      const nextDate = hasBooked ? existing.date : date ?? existing.date;
      const nextStart = hasBooked
        ? existing.startTime
        : normalizeHHMM(startTime ?? existing.startTime);
      const nextEnd = hasBooked
        ? existing.endTime
        : endTime
          ? normalizeHHMM(endTime)
          : addMinutesToTime(nextStart, 30);

      if (!hasBooked && isPastDateTime(nextDate, nextStart)) {
        throw new HttpError(400, 'Không thể cập nhật khung khám sang thời điểm đã qua.');
      }

      const durCheck = validateFixedDuration30(nextStart, nextEnd);
      if (!durCheck.ok) throw new HttpError(400, durCheck.error!);

      const capCheck = validateCapacityBound(Number(capacity), existing.bookedCount);
      if (!capCheck.ok) throw new HttpError(400, capCheck.error!);

      if (!hasBooked) {
        const conflict = findDoctorOverlapSlot(
          slots,
          nextDoctorId,
          nextDate,
          nextStart,
          nextEnd,
          existing.id
        );
        if (conflict) {
          throw new HttpError(
            409,
            `Trùng lịch với khung ${conflict.startTime} - ${conflict.endTime} của bác sĩ trong ngày ${nextDate}.`
          );
        }

        const bufViolation = findDoctorBufferViolation(
          slots,
          nextDoctorId,
          nextDate,
          nextStart,
          nextEnd,
          existing.bufferMinutes ?? DEFAULT_BUFFER_MINUTES,
          existing.id
        );
        if (bufViolation) {
          throw new HttpError(
            409,
            `Vi phạm thời gian đệm ${bufViolation.requiredGap} phút với khung ${bufViolation.slot.startTime} - ${bufViolation.slot.endTime}.`
          );
        }
      }

      let targetMaKhung = parsed.maKhung;
      if (nextDoctorId !== existing.doctorId) {
        const [khungRows] = await conn.query<RowDataPacket[]>(
          `SELECT \`MaKhung\` FROM \`khung khám\` WHERE \`MãBacsi\` = ? FOR UPDATE`,
          [nextDoctorId]
        );
        targetMaKhung = computeNextPrefixedCode(
          khungRows.map((r) => String(r['MaKhung'])),
          'K',
          2,
          10
        );
        await conn.query(
          `UPDATE \`khung khám\`
           SET \`MaKhung\` = ?, \`MãBacsi\` = ?, \`Ngày khám\` = ?, \`Giờ bắt đầu\` = ?, \`Giờ kết thúc\` = ?, \`Số lượt nhận\` = ?
           WHERE \`MaKhung\` = ? AND \`MãBacsi\` = ?`,
          [
            targetMaKhung,
            nextDoctorId,
            nextDate,
            `${nextStart}:00`,
            `${nextEnd}:00`,
            Number(capacity),
            parsed.maKhung,
            parsed.maBacsi,
          ]
        );
      } else {
        await conn.query(
          `UPDATE \`khung khám\`
           SET \`Ngày khám\` = ?, \`Giờ bắt đầu\` = ?, \`Giờ kết thúc\` = ?, \`Số lượt nhận\` = ?
           WHERE \`MaKhung\` = ? AND \`MãBacsi\` = ?`,
          [
            nextDate,
            `${nextStart}:00`,
            `${nextEnd}:00`,
            Number(capacity),
            parsed.maKhung,
            parsed.maBacsi,
          ]
        );
      }

      const nextStatus = status ?? existing.status;
      await conn.query(
        `INSERT INTO \`khungkham_meta\` (\`MaKhung\`, \`MãBacsi\`, \`status\`, \`bufferMinutes\`)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE \`status\` = VALUES(\`status\`)`,
        [targetMaKhung, nextDoctorId, nextStatus, existing.bufferMinutes ?? DEFAULT_BUFFER_MINUTES]
      );
    });

    const slots = await fetchSlots(getPool());
    res.json({ ok: true, slots });
  })
);

// Thay doi mot phan khung gio kham qua endpoint PATCH /slots/:slotId/toggle-status.
slotRouter.patch(
  '/slots/:slotId/toggle-status',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const parsed = decodeSlotId(req.params.slotId);
    if (!parsed) throw new HttpError(400, 'Mã khung khám không hợp lệ.');

    const pool = getPool();
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT k.\`MaKhung\`, k.\`MãBacsi\`, COALESCE(m.\`status\`, 'OPEN') AS status
       FROM \`khung khám\` k
       LEFT JOIN \`khungkham_meta\` m ON m.\`MaKhung\` = k.\`MaKhung\` AND m.\`MãBacsi\` = k.\`MãBacsi\`
       WHERE k.\`MaKhung\` = ? AND k.\`MãBacsi\` = ?`,
      [parsed.maKhung, parsed.maBacsi]
    );
    if (rows.length === 0) throw new HttpError(404, 'Không tìm thấy khung khám.');

    const nextStatus: SlotStatus = rows[0].status === 'OPEN' ? 'CLOSED' : 'OPEN';
    await pool.query(
      `INSERT INTO \`khungkham_meta\` (\`MaKhung\`, \`MãBacsi\`, \`status\`)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE \`status\` = VALUES(\`status\`)`,
      [parsed.maKhung, parsed.maBacsi, nextStatus]
    );

    const slots = await fetchSlots(pool);
    res.json({ ok: true, status: nextStatus, slots });
  })
);

// Xoa khung gio kham qua endpoint DELETE /slots/:slotId.
slotRouter.delete(
  '/slots/:slotId',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const parsed = decodeSlotId(req.params.slotId);
    if (!parsed) throw new HttpError(400, 'Mã khung khám không hợp lệ.');

    await withTransaction(async (conn) => {
      const slots = await fetchSlots(conn);
      const target = slots.find((s) => s.id === req.params.slotId);
      if (!target) throw new HttpError(404, 'Không tìm thấy khung giờ.');

      if (target.bookedCount > 0) {
        throw new HttpError(
          400,
          `Không thể xóa khung đã có ${target.bookedCount} người bệnh đặt. Bạn có thể chọn Đóng khung.`
        );
      }
      if (target.pendingRescheduleRequestId) {
        throw new HttpError(
          400,
          'Khung giờ đang gắn với yêu cầu đổi lịch PENDING, không thể xóa.'
        );
      }

      // Check if any historical cancelled appointments point to this slot (FK constraint)
      const [histApts] = await conn.query<RowDataPacket[]>(
        `SELECT COUNT(*) AS cnt FROM \`lịch hẹn\` WHERE \`MãKhung\` = ? AND \`MãBacsi\` = ?`,
        [parsed.maKhung, parsed.maBacsi]
      );
      if (Number(histApts[0].cnt) > 0) {
        throw new HttpError(
          400,
          'Khung giờ này đã từng có lịch sử đặt/hủy trong CSDL nên không thể xóa vật lý. Vui lòng chọn Đóng khung.'
        );
      }

      await conn.query(
        `DELETE FROM \`khungkham_meta\` WHERE \`MaKhung\` = ? AND \`MãBacsi\` = ?`,
        [parsed.maKhung, parsed.maBacsi]
      );
      await conn.query(
        `DELETE FROM \`khung khám\` WHERE \`MaKhung\` = ? AND \`MãBacsi\` = ?`,
        [parsed.maKhung, parsed.maBacsi]
      );
    });

    const slots = await fetchSlots(getPool());
    res.json({ ok: true, slots });
  })
);

// Tao hoac xu ly moi khung gio kham qua endpoint POST /slots/auto-generate/preview.
slotRouter.post(
  '/slots/auto-generate/preview',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const { doctorId, date, windowStart, windowEnd, bufferMinutes } = req.body as {
      doctorId: string;
      date: string;
      windowStart: string;
      windowEnd: string;
      bufferMinutes: BufferOptionMinutes;
    };
    const slots = await fetchSlots(getPool());
    const preview = buildAutoSlotsPreview({
      slots,
      doctorId,
      date,
      windowStart,
      windowEnd,
      bufferMinutes,
    });
    res.json({ ok: true, preview });
  })
);

// Tao hoac xu ly moi khung gio kham qua endpoint POST /slots/auto-generate.
slotRouter.post(
  '/slots/auto-generate',
  requireAuth,
  requireRole('STAFF'),
  asyncHandler(async (req, res) => {
    const { doctorId, date, windowStart, windowEnd, bufferMinutes, capacity } = req.body as {
      doctorId?: string;
      date?: string;
      windowStart?: string;
      windowEnd?: string;
      bufferMinutes?: BufferOptionMinutes;
      capacity?: number;
    };

    if (!doctorId || !date || !windowStart || !windowEnd) {
      throw new HttpError(400, 'Vui lòng cung cấp đầy đủ thông tin phát sinh khung khám.');
    }

    const buf: BufferOptionMinutes = bufferMinutes ?? DEFAULT_BUFFER_MINUTES;
    const cap = Number(capacity ?? DEFAULT_SLOT_CAPACITY);
    const capCheck = validateCapacityBound(cap, 0);
    if (!capCheck.ok) throw new HttpError(400, capCheck.error!);

    const result = await withTransaction(async (conn) => {
      const [docRows] = await conn.query<RowDataPacket[]>(
        `SELECT \`MaBacsi\`, \`Họ tên\` FROM \`bác sĩ\` WHERE \`MaBacsi\` = ?`,
        [doctorId]
      );
      if (docRows.length === 0) throw new HttpError(404, 'Bác sĩ không hợp lệ.');

      const existingSlots = await fetchSlots(conn);
      const preview = buildAutoSlotsPreview({
        slots: existingSlots,
        doctorId,
        date,
        windowStart,
        windowEnd,
        bufferMinutes: buf,
      });

      if (preview.windowError) {
        throw new HttpError(400, preview.windowError);
      }

      const validItems = preview.items.filter((i) => i.status === 'VALID');
      if (validItems.length === 0) {
        throw new HttpError(
          400,
          'Không có khung 30 phút hợp lệ nào được tạo (do thời điểm đã qua, trùng lịch hoặc vi phạm giờ đệm).'
        );
      }

      const [khungRows] = await conn.query<RowDataPacket[]>(
        `SELECT \`MaKhung\` FROM \`khung khám\` WHERE \`MãBacsi\` = ? FOR UPDATE`,
        [doctorId]
      );
      const usedCodes = khungRows.map((r) => String(r['MaKhung']));

      for (const item of validItems) {
        const nextCode = computeNextPrefixedCode(usedCodes, 'K', 2, 10);
        usedCodes.push(nextCode);

        await conn.query(
          `INSERT INTO \`khung khám\` (\`MaKhung\`, \`MãBacsi\`, \`Ngày khám\`, \`Giờ bắt đầu\`, \`Giờ kết thúc\`, \`Số lượt nhận\`, \`MãNV\`)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            nextCode,
            doctorId,
            date,
            `${item.startTime}:00`,
            `${item.endTime}:00`,
            cap,
            req.user!.profileId,
          ]
        );

        await conn.query(
          `INSERT INTO \`khungkham_meta\` (\`MaKhung\`, \`MãBacsi\`, \`status\`, \`bufferMinutes\`)
           VALUES (?, ?, 'OPEN', ?)`,
          [nextCode, doctorId, buf]
        );
      }

      return {
        count: validItems.length,
        doctorName: String(docRows[0]['Họ tên']),
      };
    });

    const slots = await fetchSlots(getPool());
    res.status(201).json({
      ok: true,
      count: result.count,
      message: `Đã phát sinh ${result.count} khung khám 30 phút (đệm ${buf}p, tối đa ${cap} BN/khung) cho ${result.doctorName}.`,
      slots,
    });
  })
);
