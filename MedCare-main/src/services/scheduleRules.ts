import {
  AppRoute,
  BufferOptionMinutes,
  DoctorRoute,
  PatientRoute,
  StaffRoute,
  TimeSlot,
  UserRole,
} from '../types/clinic';

/**
 * Quy chuẩn khung khám Giai đoạn 1:
 * - Thời lượng cố định: 30 phút / khung
 * - Sức chứa mặc định & tối đa: 3 bệnh nhân / khung
 * - Thời gian đệm mặc định: 15 phút (cấu hình 10 | 15 | 30 khi phát sinh tự động)
 */
export const FIXED_SLOT_DURATION_MINUTES = 30;
export const DEFAULT_SLOT_CAPACITY = 3;
export const MAX_SLOT_CAPACITY = 3;
export const DEFAULT_BUFFER_MINUTES: BufferOptionMinutes = 15;
export const ALLOWED_BUFFER_OPTIONS: readonly BufferOptionMinutes[] = [10, 15, 30];

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateVN(input?: string | null): string {
  if (!input) return '';
  return input.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, '$3/$2/$1');
}

export function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split('-').map((v) => parseInt(v, 10));
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return formatDateISO(dt);
}

export function getMonthDateRange(now: Date = new Date()): { from: string; to: string } {
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return {
    from: formatDateISO(start),
    to: formatDateISO(end),
  };
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((v) => parseInt(v, 10));
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function addMinutesToTime(hhmm: string, deltaMinutes: number): string {
  return minutesToTime(timeToMinutes(hhmm) + deltaMinutes);
}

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

export function isPastDate(dateStr: string, now: Date = new Date()): boolean {
  if (!dateStr) return false;
  return dateStr < formatDateISO(now);
}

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

export function validateCapacityBound(
  capacity: number,
  bookedCount: number = 0
): { ok: boolean; error?: string } {
  if (Number.isNaN(capacity) || capacity < 1) {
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

export function findDoctorOverlapSlot(
  slots: TimeSlot[],
  doctorId: string,
  date: string,
  startTime: string,
  endTime: string,
  excludeSlotId?: string
): TimeSlot | null {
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

/**
 * Kiểm tra vi phạm khoảng thời gian đệm giữa các khung khám của cùng một bác sĩ.
 * Khung mới [startTime, endTime] phải cách mọi khung khác tối thiểu `bufferMinutes` phút.
 */
export function findDoctorBufferViolation(
  slots: TimeSlot[],
  doctorId: string,
  date: string,
  startTime: string,
  endTime: string,
  bufferMinutes: number = DEFAULT_BUFFER_MINUTES,
  excludeSlotId?: string
): { slot: TimeSlot; actualGap: number; requiredGap: number } | null {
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

export interface SlotBufferInterval {
  afterSlotId: string;
  startTime: string;
  endTime: string;
  minutes: number;
}

export function getDoctorDayBufferIntervals(doctorDaySlots: TimeSlot[]): SlotBufferInterval[] {
  const sorted = [...doctorDaySlots].sort((a, b) => a.startTime.localeCompare(b.startTime));
  const gaps: SlotBufferInterval[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const curr = sorted[i];
    const next = sorted[i + 1];
    const currEnd = timeToMinutes(curr.endTime);
    const nextStart = timeToMinutes(next.startTime);
    const diff = nextStart - currEnd;
    if (diff > 0 && diff <= 30) {
      gaps.push({
        afterSlotId: curr.id,
        startTime: curr.endTime,
        endTime: next.startTime,
        minutes: diff,
      });
    }
  }
  return gaps;
}

export function isSlotAvailableForBooking(slot: TimeSlot, now: Date = new Date()): boolean {
  if (slot.status !== 'OPEN') return false;
  if (slot.pendingRescheduleRequestId) return false;
  if (slot.bookedCount >= slot.capacity) return false;
  if (isPastDateTime(slot.date, slot.startTime, now)) return false;
  return true;
}

export type AutoPreviewStatus =
  | 'VALID'
  | 'PAST_TIME'
  | 'CONFLICT_OVERLAP'
  | 'CONFLICT_BUFFER';

export interface AutoSlotPreviewItem {
  startTime: string;
  endTime: string;
  bufferEndTime: string;
  status: AutoPreviewStatus;
  reason?: string;
}

export function buildAutoSlotsPreview(params: {
  slots: TimeSlot[];
  doctorId: string;
  date: string;
  windowStart: string;
  windowEnd: string;
  bufferMinutes: BufferOptionMinutes;
  now?: Date;
}): {
  items: AutoSlotPreviewItem[];
  validCount: number;
  skippedCount: number;
  windowError?: string;
} {
  const {
    slots,
    doctorId,
    date,
    windowStart,
    windowEnd,
    bufferMinutes,
    now = new Date(),
  } = params;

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

  const items: AutoSlotPreviewItem[] = [];
  const step = FIXED_SLOT_DURATION_MINUTES + bufferMinutes;
  const acceptedTempSlots: TimeSlot[] = [];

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

    const existingPool = [...slots, ...acceptedTempSlots];
    const overlap = findDoctorOverlapSlot(existingPool, doctorId, date, slotStart, slotEnd);
    if (overlap) {
      items.push({
        startTime: slotStart,
        endTime: slotEnd,
        bufferEndTime: bufferEnd,
        status: 'CONFLICT_OVERLAP',
        reason: `Trùng khung ${overlap.startTime} - ${overlap.endTime}`,
      });
      continue;
    }

    const bufferViolation = findDoctorBufferViolation(
      existingPool,
      doctorId,
      date,
      slotStart,
      slotEnd,
      bufferMinutes
    );
    if (bufferViolation) {
      items.push({
        startTime: slotStart,
        endTime: slotEnd,
        bufferEndTime: bufferEnd,
        status: 'CONFLICT_BUFFER',
        reason: `Vi phạm giờ đệm ${bufferMinutes}p với khung ${bufferViolation.slot.startTime} - ${bufferViolation.slot.endTime}`,
      });
      continue;
    }

    items.push({
      startTime: slotStart,
      endTime: slotEnd,
      bufferEndTime: bufferEnd,
      status: 'VALID',
    });
    acceptedTempSlots.push({
      id: `preview-${cursor}`,
      doctorId,
      roomId: '',
      date,
      startTime: slotStart,
      endTime: slotEnd,
      capacity: DEFAULT_SLOT_CAPACITY,
      bookedCount: 0,
      status: 'OPEN',
      bufferMinutes,
    });
  }

  const validCount = items.filter((i) => i.status === 'VALID').length;
  return {
    items,
    validCount,
    skippedCount: items.length - validCount,
  };
}

const PATIENT_ROUTES: readonly PatientRoute[] = [
  'booking',
  'my-appointments',
  'appointment-detail',
  'profile',
];
const DOCTOR_ROUTES: readonly DoctorRoute[] = ['doctor-schedule', 'doctor-requests', 'profile'];
const STAFF_ROUTES: readonly StaffRoute[] = [
  'reception',
  'reschedule-requests',
  'statistics',
  'doctors-schedule',
  'slot-management',
  'specialties-rooms',
  'profile',
];

export function isRouteAllowedForRole(role: UserRole, route: AppRoute): boolean {
  if (role === 'PATIENT') return (PATIENT_ROUTES as readonly string[]).includes(route);
  if (role === 'DOCTOR') return (DOCTOR_ROUTES as readonly string[]).includes(route);
  return (STAFF_ROUTES as readonly string[]).includes(route);
}

export function getDefaultRouteForRole(role: UserRole): AppRoute {
  if (role === 'PATIENT') return 'booking';
  if (role === 'DOCTOR') return 'doctor-schedule';
  return 'reception';
}
