import type { BufferOptionMinutes } from '../../src/types/clinic.js';

export const FIXED_SLOT_DURATION_MINUTES = 30;
export const DEFAULT_SLOT_CAPACITY = 3;
export const MAX_SLOT_CAPACITY = 3;
export const DEFAULT_BUFFER_MINUTES: BufferOptionMinutes = 15;
export const ALLOWED_BUFFER_OPTIONS: readonly number[] = [10, 15, 30];

/** Dinh dang ngay thanh YYYY-MM-DD de trao doi voi API. */
export function formatDateISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Lay ngay gio hien tai theo dinh dang dung trong du lieu. */
export function nowFormatted(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Tao chuoi thoi diem hien tai. */
export function nowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Chuan hoa gia tri gio thanh chuoi HH:mm. */
export function normalizeHHMM(timeVal: string): string {
  return String(timeVal || '').slice(0, 5);
}

/** Doi gio HH:mm thanh tong so phut de tinh toan. */
export function timeToMinutes(hhmm: string): number {
  const [h, m] = normalizeHHMM(hhmm)
    .split(':')
    .map((v) => parseInt(v, 10));
  return (h || 0) * 60 + (m || 0);
}

/** Doi tong so phut thanh gio dang HH:mm. */
export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Cong so phut vao moc gio va tra ve HH:mm. */
export function addMinutesToTime(hhmm: string, deltaMinutes: number): string {
  return minutesToTime(timeToMinutes(hhmm) + deltaMinutes);
}

/** Kiem tra hai khoang thoi gian co giao nhau khong. */
export function timesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const sA = timeToMinutes(startA);
  const eA = timeToMinutes(endA);
  const sB = timeToMinutes(startB);
  const eB = timeToMinutes(endB);
  return sA < eB && sB < eA;
}

/** Kiem tra ngay va gio cua lich co nam trong qua khu khong. */
export function isPastDateTime(
  dateStr: string,
  startTime: string,
  now: Date = new Date()
): boolean {
  if (!dateStr || !startTime) return false;
  const todayStr = formatDateISO(now);
  if (dateStr < todayStr) return true;
  if (dateStr > todayStr) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return timeToMinutes(startTime) <= nowMinutes;
}

/** Kiem tra khung kham co dung thoi luong 30 phut. */
export function validateFixedDuration30(
  startTime: string,
  endTime: string
): { ok: boolean; error?: string } {
  const s = timeToMinutes(startTime);
  const e = timeToMinutes(endTime);
  if (e <= s) {
    return { ok: false, error: 'Giờ kết thúc phải lớn hơn giờ bắt đầu.' };
  }
  if (e - s !== FIXED_SLOT_DURATION_MINUTES) {
    return {
      ok: false,
      error: `Mỗi khung khám phải có thời lượng cố định đúng ${FIXED_SLOT_DURATION_MINUTES} phút.`,
    };
  }
  return { ok: true };
}

/** Kiem tra suc chua khung gio nam trong gioi han cho phep. */
export function validateCapacityBound(
  capacity: number,
  bookedCount: number = 0
): { ok: boolean; error?: string } {
  if (!Number.isInteger(capacity) || capacity < 1) {
    return { ok: false, error: 'Sức chứa tối thiểu phải là 1 bệnh nhân.' };
  }
  if (capacity > MAX_SLOT_CAPACITY) {
    return {
      ok: false,
      error: `Sức chứa tối đa cho mỗi khung khám là ${MAX_SLOT_CAPACITY} bệnh nhân.`,
    };
  }
  if (capacity < bookedCount) {
    return {
      ok: false,
      error: `Không thể giảm sức chứa xuống dưới số lượt đã đặt (${bookedCount}).`,
    };
  }
  return { ok: true };
}

export interface SlotLike {
  id: string;
  doctorId: string;
  date: string;
  startTime: string;
  endTime: string;
}

/** Tim khung gio khac cua cung bac si bi trung thoi gian. */
export function findDoctorOverlapSlot<T extends SlotLike>(
  slots: T[],
  doctorId: string,
  date: string,
  startTime: string,
  endTime: string,
  excludeSlotId?: string
): T | null {
  return (
    slots.find(
      (s) =>
        s.id !== excludeSlotId &&
        s.doctorId === doctorId &&
        s.date === date &&
        timesOverlap(s.startTime, s.endTime, startTime, endTime)
    ) || null
  );
}

/** Tim khung gio vi pham khoang nghi dem cua bac si. */
export function findDoctorBufferViolation<T extends SlotLike>(
  slots: T[],
  doctorId: string,
  date: string,
  startTime: string,
  endTime: string,
  bufferMinutes: number = DEFAULT_BUFFER_MINUTES,
  excludeSlotId?: string
): { slot: T; actualGap: number; requiredGap: number } | null {
  const startMin = timeToMinutes(startTime);
  const endMin = timeToMinutes(endTime);

  for (const s of slots) {
    if (s.id === excludeSlotId) continue;
    if (s.doctorId !== doctorId || s.date !== date) continue;
    if (timesOverlap(s.startTime, s.endTime, startTime, endTime)) continue;

    const sStart = timeToMinutes(s.startTime);
    const sEnd = timeToMinutes(s.endTime);

    if (sEnd <= startMin) {
      const gap = startMin - sEnd;
      if (gap < bufferMinutes) {
        return { slot: s, actualGap: gap, requiredGap: bufferMinutes };
      }
    } else if (endMin <= sStart) {
      const gap = sStart - endMin;
      if (gap < bufferMinutes) {
        return { slot: s, actualGap: gap, requiredGap: bufferMinutes };
      }
    }
  }
  return null;
}

/** Tao ban xem truoc cac khung kham tu gio bat dau, ket thuc va khoang nghi. */
export function buildAutoSlotsPreview(params: {
  slots: SlotLike[];
  doctorId: string;
  date: string;
  windowStart: string;
  windowEnd: string;
  bufferMinutes: BufferOptionMinutes;
  now?: Date;
}) {
  const { slots, doctorId, date, windowStart, windowEnd, bufferMinutes, now = new Date() } = params;
  const startMin = timeToMinutes(windowStart);
  const endMin = timeToMinutes(windowEnd);

  if (!date) {
    return { items: [], validCount: 0, skippedCount: 0, windowError: 'Vui lòng chọn ngày áp dụng.' };
  }
  if (endMin - startMin < FIXED_SLOT_DURATION_MINUTES) {
    return {
      items: [],
      validCount: 0,
      skippedCount: 0,
      windowError: `Khoảng thời gian làm việc phải tối thiểu ${FIXED_SLOT_DURATION_MINUTES} phút.`,
    };
  }

  const items: Array<{
    startTime: string;
    endTime: string;
    bufferEndTime: string;
    status: 'VALID' | 'PAST_TIME' | 'CONFLICT_OVERLAP' | 'CONFLICT_BUFFER';
    reason?: string;
  }> = [];

  const step = FIXED_SLOT_DURATION_MINUTES + bufferMinutes;
  const acceptedTemp: SlotLike[] = [];

  for (let cursor = startMin; cursor + FIXED_SLOT_DURATION_MINUTES <= endMin; cursor += step) {
    const slotStart = minutesToTime(cursor);
    const slotEnd = minutesToTime(cursor + FIXED_SLOT_DURATION_MINUTES);
    const bufferEnd = minutesToTime(cursor + FIXED_SLOT_DURATION_MINUTES + bufferMinutes);

    if (isPastDateTime(date, slotStart, now)) {
      items.push({
        startTime: slotStart,
        endTime: slotEnd,
        bufferEndTime: bufferEnd,
        status: 'PAST_TIME',
        reason: 'Thời điểm đã qua so với hiện tại',
      });
      continue;
    }

    const pool = [...slots, ...acceptedTemp];
    const overlap = findDoctorOverlapSlot(pool, doctorId, date, slotStart, slotEnd);
    if (overlap) {
      items.push({
        startTime: slotStart,
        endTime: slotEnd,
        bufferEndTime: bufferEnd,
        status: 'CONFLICT_OVERLAP',
        reason: `Trùng khung ${normalizeHHMM(overlap.startTime)} - ${normalizeHHMM(overlap.endTime)}`,
      });
      continue;
    }

    const buf = findDoctorBufferViolation(pool, doctorId, date, slotStart, slotEnd, bufferMinutes);
    if (buf) {
      items.push({
        startTime: slotStart,
        endTime: slotEnd,
        bufferEndTime: bufferEnd,
        status: 'CONFLICT_BUFFER',
        reason: `Vi phạm giờ đệm ${bufferMinutes}p với khung ${normalizeHHMM(buf.slot.startTime)} - ${normalizeHHMM(buf.slot.endTime)}`,
      });
      continue;
    }

    items.push({ startTime: slotStart, endTime: slotEnd, bufferEndTime: bufferEnd, status: 'VALID' });
    acceptedTemp.push({
      id: `preview-${cursor}`,
      doctorId,
      date,
      startTime: slotStart,
      endTime: slotEnd,
    });
  }

  const validCount = items.filter((i) => i.status === 'VALID').length;
  return { items, validCount, skippedCount: items.length - validCount };
}

/** Ghep ma khung gio va ma bac si thanh mot dinh danh. */
export function encodeSlotId(maKhung: string, maBacsi: string): string {
  return `${maKhung}__${maBacsi}`;
}

/** Tach dinh danh khung gio thanh ma khung va ma bac si. */
export function decodeSlotId(slotId: string): { maKhung: string; maBacsi: string } | null {
  const sep = slotId.indexOf('__');
  if (sep <= 0 || sep === slotId.length - 2) return null;
  const maKhung = slotId.slice(0, sep);
  const maBacsi = slotId.slice(sep + 2);
  if (!maKhung || !maBacsi || maKhung.length > 10 || maBacsi.length > 10) return null;
  return { maKhung, maBacsi };
}

/**
 * Sinh mã tiếp theo theo prefix (vd: TK -> TK41, ND -> ND21, K -> K03) đảm bảo <= maxLen ký tự.
 */
export function computeNextPrefixedCode(
  existingCodes: string[],
  prefix: string,
  padLength: number = 2,
  maxLen: number = 10
): string {
  const re = new RegExp(`^${prefix}(\\d+)$`, 'i');
  let maxNum = 0;
  for (const code of existingCodes) {
    const m = re.exec(String(code || '').trim());
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  const candidate = `${prefix}${String(maxNum + 1).padStart(padLength, '0')}`;
  if (candidate.length <= maxLen) return candidate;
  return `${prefix}${Date.now().toString(36).toUpperCase()}`.slice(0, maxLen);
}
